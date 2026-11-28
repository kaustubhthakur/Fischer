using System.ComponentModel.DataAnnotations;

namespace Fischer.API.Contracts.Authentication;

public sealed class VerifyEmailOtpRequest
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;

    [Required]
    [StringLength(10, MinimumLength = 4)]
    public string Otp { get; set; } = string.Empty;
}