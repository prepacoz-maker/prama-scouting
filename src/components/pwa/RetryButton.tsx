"use client";

export function RetryButton() {
  return (
    <button type="button" className="btn-secondary" onClick={() => window.location.reload()}>
      Riprova
    </button>
  );
}
