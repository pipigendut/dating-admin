"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { authKeys } from "@/features/auth/api";
import { api } from "@/lib/api/client";
import type { Admin, PageQuery, Paginated, Permission, Role } from "@/lib/api/types";

export const adminKeys = {
  all: ["admins"] as const,
  list: (filters: PageQuery & { search?: string }) => [...adminKeys.all, "list", filters] as const,
  roles: ["roles"] as const,
};

export function useAdmins(filters: PageQuery & { search?: string }) {
  return useQuery({
    queryKey: adminKeys.list(filters),
    queryFn: () => api<Paginated<Admin>>("/admins", { query: { ...filters } }),
    placeholderData: keepPreviousData,
  });
}

export function useCreateAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { email: string; name: string; password: string; role_id: string }) =>
      api<Admin>("/admins", { method: "POST", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminKeys.roles });
      toast.success("Admin created");
    },
  });
}

export function useUpdateAdmin() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; name?: string; role_id?: string; is_active?: boolean }) =>
      api<Admin>(`/admins/${id}`, { method: "PATCH", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      void queryClient.invalidateQueries({ queryKey: adminKeys.roles });
      void queryClient.invalidateQueries({ queryKey: authKeys.me });
      toast.success("Admin updated");
    },
  });
}

export function useResetAdminPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      api<null>(`/admins/${id}/password`, { method: "POST", body: { password } }),
    onSuccess: () => toast.success("Password reset; the admin was signed out everywhere"),
  });
}

/** Super admins only: turn off another admin's 2FA (lost device and codes). */
export function useResetTwoFactor() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/admins/${id}/2fa/reset`, { method: "POST" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.all });
      toast.success("2FA reset; the admin was signed out and sets it up again on their next sign-in");
    },
  });
}

export function useRoles() {
  return useQuery({ queryKey: adminKeys.roles, queryFn: () => api<Role[]>("/roles") });
}

export interface RoleInput {
  name: string;
  description: string;
  is_super: boolean;
  permissions: Permission[];
}

export function useSaveRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: RoleInput & { id?: string }) =>
      id ? api<Role>(`/roles/${id}`, { method: "PUT", body }) : api<Role>("/roles", { method: "POST", body }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.roles });
      void queryClient.invalidateQueries({ queryKey: authKeys.me });
      toast.success("Role saved");
    },
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/roles/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminKeys.roles });
      toast.success("Role deleted");
    },
  });
}
