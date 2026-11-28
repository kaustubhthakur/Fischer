
using Microsoft.EntityFrameworkCore;

namespace Fischer.Infrastructure.Persistence;

public class FischerDbContext : DbContext
{
    public FischerDbContext(
        DbContextOptions<FischerDbContext> options)
        : base(options)
    {
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);
    }
}
