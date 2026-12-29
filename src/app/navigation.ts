import {
  BookOpen,
  Building2,
  LayoutGrid,
  LibraryBig,
  ShieldCheck,
  Tags,
  Users,
  UserRoundCog,
} from 'lucide-react'
import { useAuth } from '@/features/auth/session'
import { hasPermission } from '@/features/auth/permissions'
type Destination = { path: string; key: string; permission?: string }
type Item = Destination & { icon: typeof LayoutGrid }
export const dashboard = { path: '/', key: 'dashboard', icon: LayoutGrid }
export const groups: { key: string; items: Item[] }[] = [
  {
    key: 'catalog',
    items: [
      { path: '/product', key: 'products', icon: BookOpen },
      { path: '/category', key: 'categories', icon: LibraryBig },
      { path: '/publisher', key: 'publishers', icon: Building2 },
      { path: '/pricing', key: 'pricing', icon: Tags },
    ],
  },
  {
    key: 'people',
    items: [
      { path: '/user', key: 'customers', icon: Users },
      { path: '/admin', key: 'admins', icon: UserRoundCog },
      { path: '/roles', key: 'roles', icon: ShieldCheck },
    ],
  },
]
export const sections = groups.flatMap((g) => g.items)
export const details: Destination[] = [
  { path: '/info', key: 'profile' },
  { path: '/dashboard/about-us', key: 'about' },
  { path: '/category/children/:id', key: 'children' },
  { path: '/roles/permission', key: 'new' },
  { path: '/roles/:id', key: 'edit' },
  ...['admin', 'product', 'pricing'].flatMap((base) => [
    { path: '/' + base + '/new', key: 'new' },
    { path: '/' + base + '/edit/:id', key: 'edit' },
  ]),
  ...['admin', 'product', 'user'].map((base) => ({
    path: '/' + base + '/info/:id',
    key: 'detail',
  })),
]

// Bind only confirmed backend identifiers. The API enforces access to catalog operations.
export function requiredPermission(route: Destination) {
  return (
    route.permission ??
    sections.find((section) => route.path.startsWith(section.path + '/'))
      ?.permission
  )
}
export function useNavigation() {
  const permissions = useAuth((state) => state.session?.permission_list)
  return groups
    .map((group) => ({
      ...group,
      items: group.items.filter(
        (item) =>
          item.permission === undefined ||
          hasPermission(permissions, item.permission),
      ),
    }))
    .filter((group) => group.items.length)
}
