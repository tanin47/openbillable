<script lang="ts">
  import { app, viewKey, type View } from '../state.svelte'

  let { sidebarCollapsed, onexpand }: { sidebarCollapsed: boolean; onexpand: () => void } = $props()

  const mac = window.openbillable.platform === 'darwin'

  function label(view: View): { text: string; icon: string | null; color: string | null } {
    if (view.kind === 'inbox') return { text: 'Inbox', icon: 'ph-tray', color: null }
    if (view.kind === 'all') return { text: 'All tasks', icon: 'ph-list-checks', color: null }
    if (view.kind === 'invoices') return { text: 'Invoices', icon: 'ph-receipt', color: null }
    if (view.kind === 'invoice') return { text: app.invoice(view.invoiceId)?.number ?? '', icon: 'ph-file-text', color: null }
    const p = app.project(view.projectId)
    return { text: p?.name ?? '', icon: null, color: p?.color ?? null }
  }
</script>

<header
  class={['h-9 shrink-0 flex items-stretch bg-base-300 border-b border-base-content/10', sidebarCollapsed && mac && 'pl-20']}
  style="-webkit-app-region: drag"
>
  <div class="flex items-center px-1 shrink-0 border-r border-base-content/10" style="-webkit-app-region: no-drag">
    {#if sidebarCollapsed}
      <button class="btn btn-ghost btn-sm btn-square rounded-none opacity-60 hover:opacity-100" title="Show sidebar" data-testid="expand-sidebar" onclick={onexpand}>
        <i class="ph ph-sidebar-simple text-lg"></i>
      </button>
    {/if}
    <button
      class="btn btn-ghost btn-xs btn-square rounded-none opacity-60 hover:opacity-100 disabled:bg-transparent disabled:opacity-100 disabled:text-base-content/25"
      title="Back"
      data-testid="nav-back"
      disabled={!app.canGoBack}
      onclick={() => app.goBack()}
    >
      <i class="ph ph-arrow-left text-sm"></i>
    </button>
    <button
      class="btn btn-ghost btn-xs btn-square rounded-none opacity-60 hover:opacity-100 disabled:bg-transparent disabled:opacity-100 disabled:text-base-content/25"
      title="Forward"
      data-testid="nav-forward"
      disabled={!app.canGoForward}
      onclick={() => app.goForward()}
    >
      <i class="ph ph-arrow-right text-sm"></i>
    </button>
  </div>
  <div class="flex items-stretch min-w-0 -mb-px overflow-x-auto [scrollbar-width:none]" data-testid="tabs">
    {#each app.tabs as view, i (viewKey(view))}
      {@const tab = label(view)}
      {@const active = i === app.activeTab}
      {@const running = app.isRunningIn(view)}
      <div
        class={[
          'group flex items-center gap-1.5 pl-2.5 pr-1 min-w-20 max-w-44 text-xs shrink border-r border-base-content/10 cursor-pointer',
          active ? 'bg-base-100' : 'text-base-content/60 hover:text-base-content hover:bg-base-content/5',
        ]}
        style="-webkit-app-region: no-drag"
        data-testid="tab"
        data-tab={tab.text}
        data-active={active}
        data-running={running}
        onclick={() => app.activate(i)}
        onauxclick={(e) => e.button === 1 && app.closeTab(i)}
      >
        {#if tab.icon}<i class="ph {tab.icon} text-sm opacity-70"></i>{/if}
        {#if tab.color}<span class="size-2 shrink-0" style:background={tab.color}></span>{/if}
        <span class="truncate flex-1">{tab.text}</span>
        {#if running}<span class="size-1.5 rounded-full bg-success shrink-0" data-testid="running-indicator"></span>{/if}
        <button
          class={['btn btn-ghost btn-xs btn-square rounded-none', !active && 'invisible group-hover:visible']}
          title="Close tab"
          data-testid="tab-close"
          onclick={(e) => { e.stopPropagation(); app.closeTab(i) }}
        >
          <i class="ph ph-x text-xs"></i>
        </button>
      </div>
    {/each}
  </div>
</header>
