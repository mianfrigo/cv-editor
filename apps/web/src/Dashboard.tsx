import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router";
import { api, authClient } from "./api.ts";

export function Dashboard() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const cvs = useQuery({ queryKey: ["cvs"], queryFn: api.list });
  const create = useMutation({
    mutationFn: () => api.create("Untitled CV"),
    onSuccess: (cv) => navigate(`/cv/${cv.id}`),
  });
  const remove = useMutation({
    mutationFn: api.remove,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["cvs"] }),
  });

  return (
    <main className="page-narrow">
      <header className="row">
        <h1>Your CVs</h1>
        <button type="button" onClick={() => create.mutate()} disabled={create.isPending}>
          New CV
        </button>
        <button
          type="button"
          className="link"
          onClick={() => authClient.signOut().then(() => navigate("/login"))}
        >
          Sign out
        </button>
      </header>
      {cvs.isPending && <p>Loading…</p>}
      {cvs.error && <p className="error">{cvs.error.message}</p>}
      <ul className="cv-list">
        {cvs.data?.map((cv) => (
          <li key={cv.id} className="card row">
            <Link to={`/cv/${cv.id}`}>{cv.title}</Link>
            <small>{new Date(cv.updatedAt).toLocaleString()}</small>
            <button
              type="button"
              className="link"
              onClick={() => confirm(`Delete "${cv.title}"?`) && remove.mutate(cv.id)}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      {cvs.data?.length === 0 && <p>No CVs yet.</p>}
    </main>
  );
}
