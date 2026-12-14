import type { ReactNode } from "react";
import BackButton from "@/components/BackButton";
import s from "./style.module.css";

interface Props {
  title: string;
  /** Show a back button (goes back in history). */
  back?: boolean;
  backLabel?: string;
  /** Optional subtitle under the title. */
  children?: ReactNode;
}

/** Back button left, page title centred. */
export default function PageHeading({ title, back, backLabel = "Terug", children }: Props) {
  return (
    <header className={s.heading}>
      <div>{back && <BackButton label={backLabel} />}</div>
      <div className={s.text}>
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
