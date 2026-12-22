interface ErrorBannerProps {
  message: string | null;
}

export function ErrorBanner({ message }: ErrorBannerProps) {
  if (!message) return null;

  return (
    <div role="alert" className="callout callout-error">
      {message}
    </div>
  );
}