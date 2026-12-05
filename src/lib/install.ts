import { create } from 'zustand'

interface InstallEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export const useInstall = create<{ event: InstallEvent | null; installed: boolean }>(() => ({
  event: null,
  installed:
    typeof window !== 'undefined' &&
    (window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true),
}))

export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    useInstall.setState({ event: e as InstallEvent })
  })
  window.addEventListener('appinstalled', () => useInstall.setState({ event: null, installed: true }))
}

export async function promptInstall(): Promise<boolean> {
  const ev = useInstall.getState().event
  if (!ev) return false
  await ev.prompt()
  const choice = await ev.userChoice
  useInstall.setState({ event: null })
  return choice.outcome === 'accepted'
}

export const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
