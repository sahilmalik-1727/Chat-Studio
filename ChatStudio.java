// Optional launcher. From this folder, use a JDK 11 or newer to run:
// java ChatStudio.java
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import java.awt.Desktop;
import java.io.IOException;
import java.net.BindException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;

public class ChatStudio {
    private static final String HOST = "127.0.0.1";
    private static final Map<String, String> TYPES = Map.ofEntries(
        Map.entry("html", "text/html; charset=utf-8"),
        Map.entry("js", "text/javascript; charset=utf-8"),
        Map.entry("css", "text/css; charset=utf-8"),
        Map.entry("png", "image/png"), Map.entry("svg", "image/svg+xml"),
        Map.entry("jpg", "image/jpeg"), Map.entry("jpeg", "image/jpeg"),
        Map.entry("webp", "image/webp"), Map.entry("avif", "image/avif"),
        Map.entry("gif", "image/gif"), Map.entry("ico", "image/x-icon"),
        Map.entry("woff2", "font/woff2"), Map.entry("woff", "font/woff"),
        Map.entry("ttf", "font/ttf"), Map.entry("otf", "font/otf")
    );

    public static void main(String[] args) throws IOException {
        Path root = Path.of(".").toRealPath();
        if (!Files.isRegularFile(root.resolve("index.html"))) {
            System.err.println("Run java ChatStudio.java from the folder containing index.html.");
            return;
        }

        // A stable address lets the browser reopen the same local project.
        HttpServer server;
        try {
            server = HttpServer.create(new InetSocketAddress(HOST, 8765), 0);
        } catch (BindException busy) {
            server = HttpServer.create(new InetSocketAddress(HOST, 0), 0);
            System.out.println("Port 8765 is in use. This session has separate browser storage.");
        }
        String host = HOST + ":" + server.getAddress().getPort();
        URI url = URI.create("http://" + host + "/");
        server.createContext("/", request -> serve(request, root, host));
        server.start();
        System.out.println("Chat Studio is running at " + url + "  (Ctrl+C to stop)");
        try {
            if (Desktop.isDesktopSupported() && Desktop.getDesktop().isSupported(Desktop.Action.BROWSE)) {
                Desktop.getDesktop().browse(url);
            }
        } catch (IOException | UnsupportedOperationException | SecurityException e) {
            System.out.println("Open the address above in your browser.");
        }
    }

    private static void serve(HttpExchange request, Path root, String host) throws IOException {
        try {
            if (!host.equals(request.getRequestHeaders().getFirst("Host"))) {
                request.sendResponseHeaders(403, -1);
                return;
            }
            boolean head = "HEAD".equals(request.getRequestMethod());
            if (!head && !"GET".equals(request.getRequestMethod())) {
                request.getResponseHeaders().set("Allow", "GET, HEAD");
                request.sendResponseHeaders(405, -1);
                return;
            }

            String path = request.getRequestURI().getPath();
            if ("/".equals(path)) path = "/index.html";
            if (path == null || (!"/index.html".equals(path)
                    && !path.matches("/(assets|css|js)/([a-zA-Z0-9_-]+/)*[a-zA-Z0-9_-][a-zA-Z0-9_.-]*"))) {
                request.sendResponseHeaders(404, -1);
                return;
            }
            String type = TYPES.get(path.substring(path.lastIndexOf('.') + 1));
            Path relative = Path.of(path.substring(1));
            Path file = root.resolve(relative);
            if (type == null || !Files.isRegularFile(file)) {
                request.sendResponseHeaders(404, -1);
                return;
            }
            // Resolve links before checking that the actual file is in the allowed folder.
            file = file.toRealPath();
            if (!file.startsWith(root.resolve(relative.getName(0)))) {
                request.sendResponseHeaders(404, -1);
                return;
            }
            request.getResponseHeaders().set("Content-Type", type);
            request.getResponseHeaders().set("X-Content-Type-Options", "nosniff");
            request.getResponseHeaders().set("Cache-Control", "no-store");
            long size = Files.size(file);
            if (head) request.getResponseHeaders().set("Content-Length", Long.toString(size));
            request.sendResponseHeaders(200, head ? -1 : size);
            if (!head) Files.copy(file, request.getResponseBody());
        } finally {
            request.close();
        }
    }
}
