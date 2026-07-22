export function AuthGate({
  authChecked,
  children,
}: {
  authChecked: boolean;
  children: React.ReactNode;
}) {
  if (!authChecked) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="fluid-mesh-bg" />
        <div className="relative z-10">
          <div className="w-8 h-8 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
