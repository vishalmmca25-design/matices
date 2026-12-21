import index from "./index.html";

const server = Bun.serve({
  port: 5173,
  routes: { "/*": index },
  development: true,
});

console.log(`Frontend running at ${server.url}`);
