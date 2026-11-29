import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ArrowLeft } from "lucide-react";

export function LegalView({
  title,
  content,
  notice,
  backHref,
  backLabel,
  lang,
}: {
  title: string;
  content: string;
  notice?: string;
  backHref: string;
  backLabel: string;
  lang: string;
}) {
  return (
    <div>
      <main className="sk-legal" lang={lang}>
        <Link href={backHref} className="sk-back">
          <ArrowLeft size={14} /> {backLabel}
        </Link>
        {notice && <p className="sk-legal-notice">{notice}</p>}
        <h1>{title}</h1>
        <div className="sk-md">
          <ReactMarkdown
            remarkPlugins={[remarkGfm]}
            components={{
              a: ({ href, children }) => (
                <a
                  href={href}
                  target={href?.startsWith("http") ? "_blank" : undefined}
                  rel={href?.startsWith("http") ? "noopener noreferrer" : undefined}
                >
                  {children}
                </a>
              ),
            }}
          >
            {content}
          </ReactMarkdown>
        </div>
      </main>
    </div>
  );
}
