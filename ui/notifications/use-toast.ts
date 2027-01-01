import * as React from "react"
import { toast as sonnerToast } from "sonner"

// Sonner-backed shim preserving the previous toast API (see git history for
// the hand-rolled Radix implementation this replaced).
const DEFAULT_DURATION = 5000

type ToastVariant = "default" | "success" | "error" | "warning"

interface ToasterToast {
  id: string
  title?: React.ReactNode
  description?: React.ReactNode
  variant?: ToastVariant
  duration?: number
}

interface ToastOptions {
  title?: React.ReactNode
  description?: React.ReactNode
  action?: React.ReactNode
  variant?: ToastVariant
  duration?: number
}

interface ToastHandle {
  id: string
  dismiss: () => void
  update: (props: Partial<ToastOptions>) => void
}

// The error utilities also run on the server (API routes), where sonner has
// no renderer; those calls were visual no-ops before and stay no-ops.
function onServer() {
  return typeof window === "undefined"
}

function fire(opts: ToastOptions, existingId?: string | number): ToastHandle {
  if (onServer()) {
    return { id: String(existingId ?? "server"), dismiss: () => {}, update: () => {} }
  }

  const options: Parameters<typeof sonnerToast>[1] = {
    id: existingId,
    description: opts.description,
    duration: opts.duration ?? DEFAULT_DURATION,
    action: opts.action,
  }

  const message = opts.title ?? ""
  let id: string | number
  switch (opts.variant) {
    case "success":
      id = sonnerToast.success(message, options)
      break
    case "error":
      id = sonnerToast.error(message, options)
      break
    case "warning":
      id = sonnerToast.warning(message, options)
      break
    default:
      id = sonnerToast(message, options)
  }

  const toastId = existingId ?? id
  return {
    id: String(toastId),
    dismiss: () => sonnerToast.dismiss(toastId),
    update: (props) => {
      fire({ ...opts, ...props }, toastId)
    },
  }
}

function toast(opts: ToastOptions): ToastHandle {
  return fire(opts)
}

function useToast() {
  return {
    // Sonner owns rendering/state; kept for API compatibility with callers
    // that read `toasts` from the previous implementation.
    toasts: [] as ToasterToast[],
    toast,
    dismiss: (toastId?: string) => sonnerToast.dismiss(toastId),
  }
}

function successToast(title: string, description?: string) {
  return toast({ title, description, variant: "success" })
}

function errorToast(title: string, description?: string) {
  return toast({ title, description, variant: "error" })
}

function warningToast(title: string, description?: string) {
  return toast({ title, description, variant: "warning" })
}

export { useToast, toast, successToast, errorToast, warningToast }
export type { ToasterToast }
