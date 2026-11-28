using System.ComponentModel.DataAnnotations;

namespace Fischer.API.Models.Authentication;

public sealed class ResendEmailOtpRequest
{
    [Required]
    [EmailAddress]
    public string Email { get; set; } = string.Empty;
}