"use client";

import { useState, useTransition } from "react";
import type { TallerUsuario } from "@/lib/taller/types";
import { crearUsuarioAction, resetPasswordAction, setUsuarioActivoAction } from "./actions";

export function NuevoUsuarioForm() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const vacio = { nombre: "", usuario: "", password: "", telefono: "", rol: "mecanico" };
  const [u, setU] = useState(vacio);

  return (
    <form
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-end"
      onSubmit={(e) => {
        e.preventDefault();
        setMsg(null);
        start(async () => {
          const r = await crearUsuarioAction(u);
          if (r.ok) {
            setMsg({ ok: true, text: `Usuario "${u.usuario.toLowerCase()}" creado` });
            setU(vacio);
          } else setMsg({ ok: false, text: r.error });
        });
      }}
    >
      <div>
        <label className="label" htmlFor="u-nombre">Nombre *</label>
        <input id="u-nombre" className="input min-h-11" value={u.nombre} onChange={(e) => setU({ ...u, nombre: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="u-usuario">Usuario *</label>
        <input id="u-usuario" className="input min-h-11" autoCapitalize="none" value={u.usuario} onChange={(e) => setU({ ...u, usuario: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="u-pass">Contraseña *</label>
        <input id="u-pass" type="password" autoComplete="new-password" className="input min-h-11" value={u.password} onChange={(e) => setU({ ...u, password: e.target.value })} />
      </div>
      <div>
        <label className="label" htmlFor="u-rol">Rol</label>
        <select id="u-rol" className="input min-h-11" value={u.rol} onChange={(e) => setU({ ...u, rol: e.target.value })}>
          <option value="mecanico">Mecánico</option>
          <option value="admin">Administrador</option>
        </select>
      </div>
      <button type="submit" className="btn btn-primary min-h-11" disabled={pending}>
        {pending ? "Creando…" : "Dar de alta"}
      </button>
      {msg && <p className={`text-sm sm:col-span-2 lg:col-span-5 ${msg.ok ? "text-emerald-600" : "text-red-600"}`}>{msg.text}</p>}
    </form>
  );
}

export function UsuarioAcciones({ u }: { u: TallerUsuario }) {
  const [pending, start] = useTransition();
  const [reset, setReset] = useState(false);
  const [pass, setPass] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex gap-1.5">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReset(!reset)}>
          Contraseña
        </button>
        <button
          type="button"
          className={u.activo ? "btn btn-danger btn-sm" : "btn btn-secondary btn-sm"}
          disabled={pending}
          onClick={() => {
            if (u.activo && !window.confirm(`¿Dar de baja a ${u.nombre}? No podrá ingresar más.`)) return;
            start(async () => {
              const r = await setUsuarioActivoAction(u.id, !u.activo);
              if (!r.ok) window.alert(r.error);
            });
          }}
        >
          {u.activo ? "Dar de baja" : "Reactivar"}
        </button>
      </div>
      {reset && (
        <form
          className="flex gap-1.5"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const r = await resetPasswordAction(u.id, pass);
              setMsg(r.ok ? "Contraseña actualizada" : r.error);
              if (r.ok) {
                setPass("");
                setReset(false);
              }
            });
          }}
        >
          <input type="password" autoComplete="new-password" className="input" placeholder="Nueva contraseña" value={pass} onChange={(e) => setPass(e.target.value)} />
          <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
            OK
          </button>
        </form>
      )}
      {msg && <p className="text-xs text-zinc-500">{msg}</p>}
    </div>
  );
}
