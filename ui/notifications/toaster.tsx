"use client"

import { Toaster as SonnerToaster } from "sonner"

function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      theme="dark"
      richColors
      visibleToasts={5}
      toastOptions={{ duration: 5000 }}
    />
  )
}

export { Toaster }
