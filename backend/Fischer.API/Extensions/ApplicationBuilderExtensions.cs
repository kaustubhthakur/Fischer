using Fischer.API.Middleware;

namespace Fischer.API.Extensions;

public static class ApplicationBuilderExtensions
{
    public static IApplicationBuilder UseApiConfiguration(
        this IApplicationBuilder app)
    {
        app.UseMiddleware<ExceptionHandlingMiddleware>();

        app.UseMiddleware<RequestLoggingMiddleware>();

        return app;
    }
}