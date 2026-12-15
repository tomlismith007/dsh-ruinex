import type { RuntimeHostContext } from './context.ts'
import { asDisposer, service } from './context.ts'
import type {
  SidebarFooterActionProps,
  SidebarFooterActionsPort,
} from '../../contracts/sidebar.ts'

export function createSidebarFooterActionsPort(context: RuntimeHostContext): SidebarFooterActionsPort | undefined {
  const slots = service(context, 'slots')
  if (slots === undefined || typeof slots.inject !== 'function' || typeof slots.register !== 'function') return undefined
  return {
    register(options) {
      return asDisposer(slots.inject?.('sidebar.footer.action', () => slots.register?.({
        name: 'sidebar.footer.action',
        id: options.id,
        order: options.order ?? 10,
        locale: options.locale ?? 'dsh-deepclaude',
      }, options.component as unknown as (props: SidebarFooterActionProps) => unknown)))
    },
  }
}
