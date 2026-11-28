using System.ComponentModel.DataAnnotations;

namespace Fischer.API.Models.Authentication;

public sealed class LoginRequest
{
    [Required]
    public string EmailOrUsername { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}