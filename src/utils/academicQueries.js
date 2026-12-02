import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../services/api.js'

const resourceNames = ['students', 'lecturers', 'courses', 'classes', 'programs']
const academicKeys = Object.fromEntries(resourceNames.map((resource) => [resource, [resource]]))

export function useAcademicRecords(resource, enabled = true) {
  if (!academicKeys[resource]) throw new Error(`Jenis data akademik tidak dikenal: ${resource}`)

  return useQuery({
    enabled,
    queryKey: academicKeys[resource],
    queryFn: async () => {
      const result = await api(`/${resource}`)
      return result[resource]
    },
  })
}

export function useCreateAcademicRecord(resource) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (values) => api(`/${resource}`, {
      method: 'POST',
      body: JSON.stringify(values),
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: academicKeys[resource] }),
  })
}

export function useUpdateAcademicRecord(resource) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, values }) => api(`/${resource}/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(values),
    }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: academicKeys[resource] }),
  })
}

export function useDeleteAcademicRecord(resource) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id) => api(`/${resource}/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: academicKeys[resource] }),
  })
}

export const useStudents = () => useAcademicRecords('students')
