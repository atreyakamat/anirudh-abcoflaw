import axios from 'axios';

// In the browser, use relative path (/api/v1) so requests go through the
// Next.js proxy rewrite → same-origin → httpOnly cookies work correctly.
// In SSR (Node.js), use the direct backend URL since the proxy doesn't apply.
const baseURL =
  typeof window !== 'undefined'
    ? process.env.NEXT_PUBLIC_API_URL || '/api/v1'
    : process.env.NEXT_PUBLIC_API_URL_INTERNAL || 'http://localhost:3001/api/v1';

const apiClient = axios.create({
  baseURL,
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

// Add Supabase Token interceptor
apiClient.interceptors.request.use(async (config) => {
  if (typeof window !== 'undefined') {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (supabaseUrl && !supabaseUrl.includes('placeholder.supabase.co')) {
      try {
        const { createClient } = await import('@/lib/supabase/client');
        const supabase = createClient();
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          config.headers.Authorization = `Bearer ${session.access_token}`;
        }
      } catch {
        // Ignore Supabase session fetch errors in local mode
      }
    }
  }
  return config;
});

// Access tokens last 15 minutes and refresh tokens are single use, so requests that expire together share one renewal.
let renewal: Promise<boolean> | null = null;

function renewSession(): Promise<boolean> {
  renewal ??= apiClient
    .post('/auth/refresh')
    .then((res) => Boolean(res.data?.data?.user))
    .catch(() => false)
    .finally(() => {
      renewal = null;
    });
  return renewal;
}

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const isAuthAttempt = /^\/auth\/(login|refresh|google)/.test(originalRequest?.url ?? '');
    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthAttempt) {
      originalRequest._retry = true;
      if (typeof window !== 'undefined' && (await renewSession())) {
        return apiClient(originalRequest);
      }
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      if (typeof window !== 'undefined' && supabaseUrl && !supabaseUrl.includes('placeholder.supabase.co')) {
        try {
          const { createClient } = await import('@/lib/supabase/client');
          const supabase = createClient();
          const { data: { session }, error: refreshError } = await supabase.auth.refreshSession();
          if (!refreshError && session) {
            originalRequest.headers.Authorization = `Bearer ${session.access_token}`;
            return apiClient(originalRequest);
          }
        } catch {
          if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/login')) {
            window.location.href = '/login';
          }
        }
      }
    }
    return Promise.reject(error);
  },
);

// Separate client for multipart form data (file uploads)
const uploadClient = axios.create({
  baseURL,
  withCredentials: true,
});

/** Above this a file goes straight to storage, because the hosted API takes only a few megabytes at a time. */
const DIRECT_ABOVE = 4 * 1024 * 1024;

async function uploadFile(path: string, file: File, params?: Record<string, string | undefined>) {
  if (file.size > DIRECT_ABOVE) {
    const { link } = (await apiClient.post('/documents/upload/link')).data.data;
    // There is no link when the server keeps files on its own disk. It takes the whole file then.
    if (link) {
      const sent = await fetch(link.url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
      if (!sent.ok) throw new Error('The file could not be sent. Please try again.');
      return apiClient.post(path, { ticket: link.ticket, name: file.name, type: file.type }, { params });
    }
  }
  const formData = new FormData();
  formData.append('file', file);
  return uploadClient.post(path, formData, { params, headers: { 'Content-Type': 'multipart/form-data' } });
}

export default apiClient;

export const api = {
  auth: {
    login: (data: { username: string; password: string }) => apiClient.post('/auth/login', data),
    googleLogin: (token: string) => apiClient.post('/auth/google', { token }),
    logout: () => apiClient.post('/auth/logout'),
    me: () => apiClient.get('/auth/me'),
    refresh: () => apiClient.post('/auth/refresh'),
  },
  appointments: {
    list: (params?: any) => apiClient.get('/appointments', { params }),
    get: (id: string) => apiClient.get(`/appointments/${id}`),
    create: (data: any) => apiClient.post('/appointments', data),
    update: (id: string, data: any) => apiClient.put(`/appointments/${id}`, data),
    // The backend exposes a single status endpoint (PUT /:id/status) that enforces the allowed transitions.
    updateStatus: (id: string, data: { status: string; reason?: string }) => apiClient.put(`/appointments/${id}/status`, data),
    confirm: (id: string, reason?: string) => apiClient.put(`/appointments/${id}/status`, { status: 'CONFIRMED', reason }),
    reject: (id: string, reason?: string) => apiClient.put(`/appointments/${id}/status`, { status: 'REJECTED', reason }),
    cancel: (id: string, reason?: string) => apiClient.put(`/appointments/${id}/status`, { status: 'CANCELLED', reason }),
    complete: (id: string) => apiClient.put(`/appointments/${id}/status`, { status: 'COMPLETED' }),
    addNote: (id: string, content: string) => apiClient.post(`/appointments/${id}/notes`, { content }),
    today: () => apiClient.get('/appointments/today'),
    upcoming: (limit?: number) => apiClient.get('/appointments/upcoming', { params: { limit } }),
    statusCounts: () => apiClient.get('/appointments/status-counts'),
  },
  clients: {
    list: (params?: any) => apiClient.get('/clients', { params }),
    get: (id: string) => apiClient.get(`/clients/${id}`),
    create: (data: any) => apiClient.post('/clients', data),
    update: (id: string, data: any) => apiClient.put(`/clients/${id}`, data),
    timeline: (id: string) => apiClient.get(`/clients/timeline/${id}`),
    remove: (id: string) => apiClient.delete(`/clients/${id}`),
  },
  blogs: {
    list: (params?: any) => apiClient.get('/blogs', { params }),
    published: (params?: any) => apiClient.get('/blogs/published', { params }),
    get: (id: string) => apiClient.get(`/blogs/${id}`),
    bySlug: (slug: string) => apiClient.get(`/blogs/slug/${slug}`),
    getBySlug: (slug: string) => apiClient.get(`/blogs/slug/${slug}`),
    categories: () => apiClient.get('/blogs/categories'),
    create: (data: any) => apiClient.post('/blogs', data),
    update: (id: string, data: any) => apiClient.put(`/blogs/${id}`, data),
    publish: (id: string) => apiClient.post(`/blogs/${id}/publish`),
  },
  faqs: {
    list: (params?: any) => apiClient.get('/faqs', { params }),
    published: (params?: any) => apiClient.get('/faqs', { params: { ...params, isVisible: true } }),
    categories: () => apiClient.get('/faqs/categories'),
    create: (data: any) => apiClient.post('/faqs', data),
    update: (id: string, data: any) => apiClient.put(`/faqs/${id}`, data),
    reorder: (items: any[]) => apiClient.put('/faqs/reorder/batch', { items }),
  },
  payments: {
    list: (params?: any) => apiClient.get('/payments', { params }),
    get: (id: string) => apiClient.get(`/payments/${id}`),
    create: (data: any) => apiClient.post('/payments', data),
    update: (id: string, data: any) => apiClient.put(`/payments/${id}`, data),
    revenue: (startDate?: string, endDate?: string) => apiClient.get('/payments/revenue', { params: { startDate, endDate } }),
  },
  notifications: {
    list: (params?: any) => apiClient.get('/notifications', { params }),
    unreadCount: () => apiClient.get('/notifications/unread-count'),
    markRead: (id: string) => apiClient.post(`/notifications/${id}/read`),
    markAllRead: () => apiClient.post('/notifications/read-all'),
  },
  analytics: {
    dashboard: () => apiClient.get('/analytics/dashboard'),
    appointmentTrends: (days?: number) => apiClient.get('/analytics/appointment-trends', { params: { days } }),
    revenue: (months?: number) => apiClient.get('/analytics/revenue', { params: { months } }),
  },
  auditLogs: {
    list: (params?: any) => apiClient.get('/audit-logs', { params }),
  },
  settings: {
    // Staff view: includes settings that are hidden from the public site.
    list: () => apiClient.get('/settings/all'),
    update: (key: string, value: any) => apiClient.put(`/settings/${key}`, { value }),
  },
  search: {
    global: (q: string) => apiClient.get('/search', { params: { q } }),
  },
  calendar: {
    getAppointments: (startDate: string, endDate: string) => apiClient.get('/calendar/appointments', { params: { startDate, endDate } }),
    getSlots: (date: string) => apiClient.get('/calendar/slots', { params: { date } }),
  },
  users: {
    list: (params?: any) => apiClient.get('/users', { params }),
    create: (data: { email: string; username: string; password: string; firstName: string; lastName: string; role: string }) =>
      apiClient.post('/users', data),
    update: (id: string, data: { email?: string; firstName?: string; lastName?: string; role?: string; isActive?: boolean }) =>
      apiClient.put(`/users/${id}`, data),
    resetPassword: (id: string, newPassword: string) => apiClient.put(`/users/${id}/password`, { newPassword }),
  },
  documents: {
    list: (params?: { clientId?: string; appointmentId?: string }) => apiClient.get('/documents', { params }),
    upload: (file: File, params?: { clientId?: string; appointmentId?: string }) => uploadFile('/documents/upload', file, params),
    remove: (id: string) => apiClient.delete(`/documents/${id}`),
    downloadUrl: (id: string) => `${baseURL}/documents/${id}/download`,
    uploadPublic: (file: File) => uploadFile('/documents/upload/public', file),
  },
  portal: {
    sendOtp: (phone: string, email?: string) => apiClient.post('/portal/send-otp', { phone, email }),
    verifyOtp: (phone: string, code: string) => apiClient.post('/portal/verify-otp', { phone, code }),
    login: (phone: string, email?: string) => apiClient.post('/portal/login', { phone, email }),
    logout: () => apiClient.post('/portal/logout'),
    me: () => apiClient.get('/portal/me'),
    summary: () => apiClient.get('/portal/summary'),
    documents: () => apiClient.get('/portal/documents'),
    appointments: () => apiClient.get('/portal/appointments'),
    uploadDocument: (file: File) => uploadFile('/portal/documents/upload', file),
    reschedule: (data: { appointmentId: string; preferredDate: string; preferredTime: string; reason?: string }) =>
      apiClient.post('/portal/appointments/reschedule', data),
  },
  contact: {
    send: (data: { name: string; email: string; phone?: string; message: string }) => apiClient.post('/contact', data),
  },
  enquiries: {
    list: (params?: { status?: string; search?: string; page?: number; limit?: number }) => apiClient.get('/enquiries', { params }),
    waiting: () => apiClient.get('/enquiries/waiting'),
    team: () => apiClient.get('/enquiries/team'),
    get: (id: string) => apiClient.get(`/enquiries/${id}`),
    create: (data: { name: string; phone?: string; email?: string; message: string; source: string }) => apiClient.post('/enquiries', data),
    update: (id: string, data: Record<string, unknown>) => apiClient.put(`/enquiries/${id}`, data),
    addActivity: (id: string, text: string) => apiClient.post(`/enquiries/${id}/activity`, { text }),
    toClient: (id: string) => apiClient.post(`/enquiries/${id}/client`),
  },
  extras: {
    list: () => apiClient.get('/extras'),
    set: (id: string, enabled: boolean) => apiClient.put(`/extras/${id}`, { enabled }),
  },
  staffTasks: {
    list: (params: { whose: 'mine' | 'all'; state: 'open' | 'done' }) => apiClient.get('/staff-tasks', { params }),
    create: (data: { title: string; dueOn?: string; assignedToId: string }) => apiClient.post('/staff-tasks', data),
    update: (id: string, data: { done?: boolean }) => apiClient.put(`/staff-tasks/${id}`, data),
    remove: (id: string) => apiClient.delete(`/staff-tasks/${id}`),
  },
  attendance: {
    today: () => apiClient.get('/attendance/today'),
    month: (month: string) => apiClient.get('/attendance', { params: { month } }),
    checkIn: () => apiClient.post('/attendance/check-in'),
    checkOut: () => apiClient.post('/attendance/check-out'),
    correct: (id: string, data: { inAt?: string; outAt?: string | null; reason: string }) => apiClient.put(`/attendance/${id}`, data),
  },
  automations: {
    switches: () => apiClient.get('/automations/switches'),
    setSwitch: (id: string, enabled: boolean) => apiClient.put(`/automations/switches/${id}`, { enabled }),
    list: () => apiClient.get('/automations'),
    logs: () => apiClient.get('/automations/logs'),
    toggle: (id: string) => apiClient.post(`/automations/${id}/toggle`),
    trigger: (id: string, payload?: any) => apiClient.post(`/automations/${id}/trigger`, payload),
  },
  get: <T = any>(url: string, config?: any) => apiClient.get<T>(url, config),
  post: <T = any>(url: string, data?: any, config?: any) => apiClient.post<T>(url, data, config),
  put: <T = any>(url: string, data?: any, config?: any) => apiClient.put<T>(url, data, config),
  delete: <T = any>(url: string, config?: any) => apiClient.delete<T>(url, config),
};