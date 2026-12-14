import { useLocation, useNavigate } from "react-router-dom";
import s from "./style.module.css";

interface Props {
  label?: string;
}

/**
 * "Back Btn" — arrow plus label ("Terug" / "Teruggaan"). Goes back in history;
 * hidden when the page was opened directly (no earlier page in this app).
 */
export default function BackButton({ label = "Teruggaan" }: Props) {
  const navigate = useNavigate();
  // The first entry of a session has key "default"
  if (useLocation().key === "default") return null;

  return (
    <button className={s.back} type="button" onClick={() => navigate(-1)}>
      <span className={s.arrow} aria-hidden="true">←</span>
      {label}
    </button>
  );
}
