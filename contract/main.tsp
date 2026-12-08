import "@typespec/http";

using TypeSpec.Http;

@service(#{ title: "Task Tracker" })
namespace TaskTracker;

@route("/health.json")
@get
op getHealth(): { status: "ok" };
