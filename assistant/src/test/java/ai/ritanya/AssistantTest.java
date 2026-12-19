package ai.ritanya;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import java.net.InetSocketAddress;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class AssistantTest {
    final String secret="x".repeat(36);
    final QcAssistant.Question q=new QcAssistant.Question("bn","সেলাই", List.of(new QcAssistant.Passage("QC01","সেলাই পরীক্ষা করুন")));
    @Test void authAndNoModel(){
        var svc=new QcAssistant(secret,"","http://localhost");
        assertThrows(ResponseStatusException.class,()->svc.answer("bad",q));
        assertEquals("retrieval",svc.answer("Bearer "+secret,q).mode());
    }
    @Test void ollamaResponseAndFallback() throws Exception {
        var server=HttpServer.create(new InetSocketAddress("127.0.0.1",0),0);
        server.createContext("/api/chat",http->{
            byte[] bytes="{\"message\":{\"content\":\"[QC01] Review seams\"}}".getBytes();
            http.sendResponseHeaders(200,bytes.length);
            http.getResponseBody().write(bytes);
            http.close();
        });
        server.start();
        var svc=new QcAssistant(secret,"model","http://127.0.0.1:"+server.getAddress().getPort());
        try { assertEquals("llm",svc.answer("Bearer "+secret,q).mode()); }
        finally { server.stop(0); }
        assertEquals("fallback",svc.answer("Bearer "+secret,q).mode());
    }
}
