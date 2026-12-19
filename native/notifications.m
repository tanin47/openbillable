#import <Foundation/Foundation.h>
#import <UserNotifications/UserNotifications.h>
#include <node_api.h>

typedef struct {
  napi_deferred deferred;
  napi_threadsafe_function tsfn;
} Request;

typedef struct {
  Request *request;
  void *result;
  void *error;
} Completion;

static NSString *authorizationName(UNAuthorizationStatus status) {
  switch (status) {
    case UNAuthorizationStatusDenied: return @"denied";
    case UNAuthorizationStatusAuthorized: return @"authorized";
    case UNAuthorizationStatusProvisional: return @"provisional";
    default: return @"notDetermined";
  }
}

static NSString *settingName(UNNotificationSetting setting) {
  switch (setting) {
    case UNNotificationSettingEnabled: return @"enabled";
    case UNNotificationSettingDisabled: return @"disabled";
    default: return @"notSupported";
  }
}

static napi_value toJs(napi_env env, id value) {
  napi_value result;
  if ([value isKindOfClass:[NSDictionary class]]) {
    napi_create_object(env, &result);
    for (NSString *key in (NSDictionary *)value) {
      napi_set_named_property(env, result, key.UTF8String, toJs(env, ((NSDictionary *)value)[key]));
    }
  } else if ([value isKindOfClass:[NSNumber class]]) {
    napi_get_boolean(env, [value boolValue], &result);
  } else {
    napi_create_string_utf8(env, [value UTF8String], NAPI_AUTO_LENGTH, &result);
  }
  return result;
}

static void settle(napi_env env, napi_value callback, void *context, void *data) {
  Completion *completion = data;
  Request *request = completion->request;
  NSDictionary *result = CFBridgingRelease(completion->result);
  NSString *error = completion->error ? CFBridgingRelease(completion->error) : nil;
  if (env) {
    if (error) {
      napi_value message, jsError;
      napi_create_string_utf8(env, error.UTF8String, NAPI_AUTO_LENGTH, &message);
      napi_create_error(env, NULL, message, &jsError);
      napi_reject_deferred(env, request->deferred, jsError);
    } else {
      napi_resolve_deferred(env, request->deferred, toJs(env, result));
    }
  }
  napi_release_threadsafe_function(request->tsfn, napi_tsfn_release);
  free(request);
  free(completion);
}

static napi_value startRequest(napi_env env, Request **out) {
  napi_value promise, name;
  Request *request = calloc(1, sizeof(Request));
  napi_create_promise(env, &request->deferred, &promise);
  napi_create_string_utf8(env, "notifications", NAPI_AUTO_LENGTH, &name);
  napi_create_threadsafe_function(env, NULL, NULL, name, 0, 1, NULL, NULL, NULL, settle, &request->tsfn);
  *out = request;
  return promise;
}

static void finish(Request *request, NSDictionary *result, NSError *error) {
  Completion *completion = calloc(1, sizeof(Completion));
  completion->request = request;
  completion->result = (void *)CFBridgingRetain(result ?: @{});
  completion->error = error ? (void *)CFBridgingRetain(error.localizedDescription) : NULL;
  napi_call_threadsafe_function(request->tsfn, completion, napi_tsfn_blocking);
}

static napi_value getSettings(napi_env env, napi_callback_info info) {
  Request *request;
  napi_value promise = startRequest(env, &request);
  [[UNUserNotificationCenter currentNotificationCenter] getNotificationSettingsWithCompletionHandler:^(UNNotificationSettings *settings) {
    finish(request, @{
      @"authorization": authorizationName(settings.authorizationStatus),
      @"badge": settingName(settings.badgeSetting),
      @"alert": settingName(settings.alertSetting),
    }, nil);
  }];
  return promise;
}

static napi_value requestAuthorization(napi_env env, napi_callback_info info) {
  Request *request;
  napi_value promise = startRequest(env, &request);
  UNAuthorizationOptions options = UNAuthorizationOptionAlert | UNAuthorizationOptionSound | UNAuthorizationOptionBadge;
  [[UNUserNotificationCenter currentNotificationCenter] requestAuthorizationWithOptions:options
                                                                      completionHandler:^(BOOL granted, NSError *error) {
    finish(request, @{@"granted": @(granted)}, nil);
  }];
  return promise;
}

NAPI_MODULE_INIT() {
  napi_value fn;
  napi_create_function(env, "getSettings", NAPI_AUTO_LENGTH, getSettings, NULL, &fn);
  napi_set_named_property(env, exports, "getSettings", fn);
  napi_create_function(env, "requestAuthorization", NAPI_AUTO_LENGTH, requestAuthorization, NULL, &fn);
  napi_set_named_property(env, exports, "requestAuthorization", fn);
  return exports;
}
