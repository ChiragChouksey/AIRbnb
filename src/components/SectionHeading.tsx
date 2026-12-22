import { Reveal } from "./Reveal";

export function SectionHeading({
  eyebrow,
  title,
  subtitle,
  align = "left",
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  align?: "left" | "center";
}) {
  return (
    <Reveal className={align === "center" ? "text-center" : ""}>
      <p
        className={`text-xs font-extrabold tracking-[0.2em] uppercase ${
          align === "center" ? "" : ""
        }`}
        style={{ color: "var(--color-brand)" }}
      >
        {eyebrow}
      </p>
      <h2 className="mt-3 max-w-2xl text-4xl leading-[1.05] font-extrabold tracking-tight text-balance md:text-5xl">
        {title}
      </h2>
      {subtitle && (
        <p
          className={`mt-4 max-w-xl text-lg text-ink/60 ${
            align === "center" ? "mx-auto" : ""
          }`}
        >
          {subtitle}
        </p>
      )}
    </Reveal>
  );
}
