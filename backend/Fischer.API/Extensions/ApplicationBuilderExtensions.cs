using Fischer.API.Models.Authentication;
using Fischer.Application.Authentication.Commands;
using Fischer.Application.Authentication.Services;
using Microsoft.AspNetCore.Mvc;

namespace Fischer.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public sealed class AuthController : ControllerBase
{
    private readonly IAuthenticationService _authenticationService;

    public AuthController(IAuthenticationService authenticationService)
    {
        _authenticationService = authenticationService;
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register(
        [FromBody] RegisterRequest request,
        CancellationToken cancellationToken)
    {
        var command = new RegisterCommand(
            request.Username,
            request.FullName,
            request.Email,
            request.Password);

        var result = await _authenticationService.RegisterAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("verify-email")]
    public async Task<IActionResult> VerifyEmail(
        [FromBody] VerifyEmailOtpRequest request,
        CancellationToken cancellationToken)
    {
        var command = new VerifyEmailOtpCommand(
            request.Email,
            request.Otp);

        var result = await _authenticationService.VerifyEmailAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("resend-otp")]
    public async Task<IActionResult> ResendOtp(
        [FromBody] ResendEmailOtpRequest request,
        CancellationToken cancellationToken)
    {
        var command = new ResendEmailOtpCommand(request.Email);

        var result = await _authenticationService.ResendEmailOtpAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("login")]
    public async Task<IActionResult> Login(
        [FromBody] LoginRequest request,
        CancellationToken cancellationToken)
    {
        var command = new LoginCommand(
            request.EmailOrUsername,
            request.Password);

        var result = await _authenticationService.LoginAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(
        [FromBody] ForgotPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var command = new ForgotPasswordCommand(request.Email);

        var result = await _authenticationService.ForgotPasswordAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("reset-password")]
    public async Task<IActionResult> ResetPassword(
        [FromBody] ResetPasswordRequest request,
        CancellationToken cancellationToken)
    {
        var command = new ResetPasswordCommand(
            request.Email,
            request.Otp,
            request.NewPassword);

        var result = await _authenticationService.ResetPasswordAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("refresh-token")]
    public async Task<IActionResult> RefreshToken(
        [FromBody] RefreshTokenRequest request,
        CancellationToken cancellationToken)
    {
        var command = new RefreshTokenCommand(
            request.AccessToken,
            request.RefreshToken);

        var result = await _authenticationService.RefreshTokenAsync(
            command,
            cancellationToken);

        return Ok(result);
    }

    [HttpPost("logout")]
    public async Task<IActionResult> Logout(
        [FromBody] LogoutRequest request,
        CancellationToken cancellationToken)
    {
        var command = new LogoutCommand(request.RefreshToken);

        await _authenticationService.LogoutAsync(
            command,
            cancellationToken);

        return NoContent();
    }
}