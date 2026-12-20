/** 断った理由や本文の誤りなど、利用者への知らせ。 */
export function Messages({ messages }: { readonly messages: readonly string[] }) {
  return (
    <footer role="status">
      {messages.map((m) => (
        <p key={m}>{m}</p>
      ))}
    </footer>
  );
}
