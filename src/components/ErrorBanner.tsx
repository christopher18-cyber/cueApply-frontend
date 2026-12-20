interface ErrorBannerProps {
  message: string | null;
}

export function ErrorBanner({ message }: ErrorBannerProps) {
  if (!message) return null;

  return (
    <div role="alert" style={{ color: "#b91c1c", marginBottom: "0.75rem" }}>
      {message}
    </div>
  );
}