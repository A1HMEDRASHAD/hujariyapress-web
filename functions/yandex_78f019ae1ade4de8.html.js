export async function onRequest() {
  return new Response(`<html>
    <head>
        <meta http-equiv="Content-Type" content="text/html; charset=UTF-8">
    </head>
    <body>Verification: 78f019ae1ade4de8</body>
</html>`, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}
