// Check the reviewed text again after a browser permission prompt. A retired
// field must not take focus or report success for the next review.
export function copyField(button: HTMLButtonElement, field: HTMLInputElement | HTMLTextAreaElement, status: HTMLElement,
  current: (text: string) => boolean, success: string) {
  let latest = 0;
  field.addEventListener('copy', event => {
    if (!current(field.value)) event.preventDefault();
  });
  button.addEventListener('click', async event => {
    const text = field.value;
    if (!event.isTrusted || !text || !current(text)) return;
    const attempt = ++latest, focus = document.activeElement;
    const valid = () => attempt === latest && current(text);
    try {
      await navigator.clipboard.writeText(text);
      if (valid()) status.textContent = success;
    } catch {
      if (!valid()) return;
      if (document.activeElement === focus && (focus === button || focus === document.body || focus === field)) {
        field.focus();
        field.select();
        status.textContent = 'Clipboard unavailable. Copy the selected text manually.';
      } else status.textContent = 'Clipboard unavailable. Select the text and copy it manually.';
    }
  });
  return () => { ++latest; };
}
