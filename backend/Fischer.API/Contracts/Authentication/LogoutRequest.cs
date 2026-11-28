using System.ComponentModel.DataAnnotations;

namespace Fischer.API.Contracts.Authentication;

public sealed class LogoutRequest
{
    [Required]
    public string RefreshToken { get; set; } = string.Empty;
}