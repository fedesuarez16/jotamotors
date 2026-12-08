"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { subirFoto } from "./fotos-client";

interface Props {
  ordenId: string;
  etapa?: "recepcion" | "trabajo";
  tareaId?: string | null;
  label?: string;
  big?: boolean;
  conComentario?: boolean;
}

/** Botón de cámara: abre la cámara trasera en tablet/celular, comprime y sube. */
export function FotoUploader({ ordenId, etapa = "trabajo", tareaId, label = "Foto", big, conComentario = true }: Props) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [comentario, setComentario] = useState("");
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<{ subiendo: boolean; error?: string; ok?: string }>({ subiendo: false });

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setEstado({ subiendo: true });
    let errores = 0;
    let ultimoError = "";
    for (const file of Array.from(files)) {
      const r = await subirFoto({ file, ordenId, etapa, tareaId, comentario: comentario || null });
      if (!r.ok) {
        errores++;
        ultimoError = r.error;
      }
    }
    if (input.current) input.current.value = "";
    setComentario("");
    setAbierto(false);
    setEstado(errores ? { subiendo: false, error: ultimoError } : { subiendo: false, ok: "Foto subida" });
    router.refresh();
  }

  const btn = big ? "btn btn-secondary min-h-14 flex-1 text-base" : "btn btn-secondary btn-sm";

  return (
    <div className={`flex flex-col gap-2 ${abierto ? "col-span-full" : ""}`}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={(e) => onFiles(e.target.files)}
      />
      {conComentario && abierto ? (
        <div className="flex flex-col gap-2 rounded-lg border border-zinc-200 bg-zinc-50 p-2 sm:flex-row">
          <input
            className="input"
            placeholder="Comentario (opcional)"
            value={comentario}
            onChange={(e) => setComentario(e.target.value)}
          />
          <div className="flex gap-2">
            <button type="button" className="btn btn-primary flex-1" disabled={estado.subiendo} onClick={() => input.current?.click()}>
              {estado.subiendo ? "Subiendo…" : "Tomar / elegir"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          className={btn}
          disabled={estado.subiendo}
          onClick={() => (conComentario ? setAbierto(true) : input.current?.click())}
        >
          <svg xmlns="http://www.w3.org/2000/svg" width={big ? 22 : 15} height={big ? 22 : 15} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          {estado.subiendo ? "Subiendo…" : label}
        </button>
      )}
      {estado.error && <p className="text-xs text-red-600">{estado.error}</p>}
      {estado.ok && !estado.error && <p className="text-xs text-emerald-600">{estado.ok}</p>}
    </div>
  );
}
