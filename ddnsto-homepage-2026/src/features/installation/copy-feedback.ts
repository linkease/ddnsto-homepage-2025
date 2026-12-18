const restoreTimers = new WeakMap<HTMLElement, number>();

/** A restore label makes the feedback temporary. Errors stay available for manual copying. */
export function setCopyFeedback(
  element: HTMLElement,
  text: string,
  restoreText?: string,
) {
  window.clearTimeout(restoreTimers.get(element));
  restoreTimers.delete(element);
  element.textContent = text;
  element.toggleAttribute('data-copied', restoreText !== undefined);
  if (restoreText === undefined) return;
  restoreTimers.set(
    element,
    window.setTimeout(() => {
      restoreTimers.delete(element);
      if (element.textContent === text) element.textContent = restoreText;
      element.removeAttribute('data-copied');
    }, 2200),
  );
}
