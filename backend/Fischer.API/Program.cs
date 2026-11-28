using Fischer.API.Extensions;

var builder = WebApplication.CreateBuilder(args);


builder.Services.AddApiServices(builder.Configuration);



var app = builder.Build();

app.UseApiConfiguration();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseHttpsRedirection();

app.UseAuthentication();

app.UseAuthorization();

app.MapControllers();

app.Run();