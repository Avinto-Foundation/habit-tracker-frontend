import { api } from './client'
import type {
  AdminReport,
  AdminStats,
  MyReport,
  NewReport,
  NumberedPage,
  ReportAction,
  ReportStatus,
  Role,
  StaffUser,
} from './types'

/** POST /reports/: report a person or a feed item. */
export async function createReport(report: NewReport): Promise<MyReport> {
  const response = await api.post<MyReport>('/reports/', report)
  return response.data
}

/** GET /admin/reports/: 20 a page, newest first. */
export async function getReports(
  status: ReportStatus | 'all',
  page = 1,
): Promise<NumberedPage<AdminReport>> {
  const response = await api.get<NumberedPage<AdminReport>>('/admin/reports/', {
    params: { status, page },
  })
  return response.data
}

/** POST /admin/reports/<id>/resolve/ */
export async function resolveReport(
  id: number,
  action: ReportAction,
  note = '',
): Promise<AdminReport> {
  const response = await api.post<AdminReport>(`/admin/reports/${id}/resolve/`, { action, note })
  return response.data
}

export interface UserFilters {
  search?: string
  role?: Role | ''
  /** '' = everyone. */
  active?: 'true' | 'false' | ''
  page?: number
}

/** GET /admin/users/: 20 a page, newest first. Empty filters are left out. */
export async function getStaffUsers(filters: UserFilters = {}): Promise<NumberedPage<StaffUser>> {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined),
  )
  const response = await api.get<NumberedPage<StaffUser>>('/admin/users/', { params })
  return response.data
}

/** PATCH /admin/users/<id>/: deactivate / reactivate, or (admins) change the role. */
export async function updateStaffUser(
  id: number,
  changes: { is_active?: boolean; role?: Role },
): Promise<StaffUser> {
  const response = await api.patch<StaffUser>(`/admin/users/${id}/`, changes)
  return response.data
}

/** GET /admin/stats/ (admins). */
export async function getAdminStats(): Promise<AdminStats> {
  const response = await api.get<AdminStats>('/admin/stats/')
  return response.data
}
