using System.ComponentModel.DataAnnotations;

namespace Fischer.API.Contracts.Authentication;

public sealed class RefreshTokenRequest
{
    [Required]
    public string AccessToken { get; set; } = string.Empty;

    [Required]
    public string RefreshToken { get; set; } = string.Empty;
}