using System.ComponentModel.DataAnnotations;

namespace Fischer.API.Models.Authentication;

public sealed class LogoutRequest
{
    [Required]
    public string RefreshToken { get; set; } = string.Empty;
}