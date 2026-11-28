import axios from 'axios'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || '/api', timeout: 20_000 })

api.interceptors.request.use((config) => {
  const token = sessionStorage.getItem('typebridge-token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export function errorMessage(error: unknown) {
  if (axios.isAxiosError(error)) return error.response?.data?.error ?? error.message
  return error instanceof Error ? error.message : 'Something went wrong'
}