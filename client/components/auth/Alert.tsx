interface Props {
  tone?: "error" | "success";
  children: React.ReactNode;
}

export function Alert({ tone = "error", children }: Props) {
  const styles =
    tone === "error"
      ? "bg-red-50 text-red-700"
      : "bg-green-50 text-green-700";

  return (
    <p role="alert" className={`rounded-lg px-3 py-2 text-sm ${styles}`}>
      {children}
    </p>
  );
}