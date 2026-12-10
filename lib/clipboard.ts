/** Copy text. navigator.clipboard needs a secure context; the phone may load the app over plain http on the LAN. */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy"); // deprecated, but the only option without https
  ta.remove();
}
