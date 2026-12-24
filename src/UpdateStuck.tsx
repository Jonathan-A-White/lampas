// src/UpdateStuck.tsx: what stands where a button would while pwa-kit/app-update is 'stuck' (he tapped, the page reloaded and the old version would not let go):
// plain words, nothing to tap. The banner (src/UpdateBanner.tsx) and About's What's new (src/whatsNew/WhatsNewSection.tsx) both draw it.
export function UpdateStuck({ className }: { className?: string }) {
  return (
    <span className={className}>
      Close the app and open it again to finish the update.
    </span>
  );
}
