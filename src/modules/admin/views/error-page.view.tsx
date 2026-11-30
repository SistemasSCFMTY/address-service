import { Layout } from "./layout.view";

export function ErrorPage({ title, message }: { title: string; message: string }) {
  return (
    <Layout title={title} narrow>
      <h1>{title}</h1>
      <p>{message}</p>
      <p>
        <a href="/admin/login">Ir al inicio de sesión</a>
      </p>
    </Layout>
  );
}
