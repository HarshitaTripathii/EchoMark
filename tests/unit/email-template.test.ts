import { describe, expect, it } from "vitest";
import { confirmationEmail, digestEmail } from "../../worker/src/email";

describe("email templates", () => {
  it("builds the confirmation email with both links", () => {
    const email = confirmationEmail(
      "https://email.harshita.xyz/api/confirm?token=abc",
      "https://email.harshita.xyz/api/off?token=def",
    );
    expect(email.subject).toBe("Confirm your X bookmarks by email");
    expect(email.html).toContain("Confirm email");
    expect(email.html).toContain("api/confirm?token=abc");
    expect(email.html).toContain("api/off?token=def");
    expect(email.text).toContain("three days");
  });

  it("builds a one-topic digest with no post counts or numbering", () => {
    const email = digestEmail(
      "Sports",
      [
        {
          author: "@matchdaynotes",
          text: "The 70th-minute substitution changed the game.",
          url: "https://x.com/matchdaynotes/status/1",
        },
      ],
      "https://email.harshita.xyz/api/pause?token=abc",
      "https://email.harshita.xyz/api/off?token=def",
    );
    expect(email.subject).toBe("X posts worth another look");
    expect(email.html).toContain("Sports");
    expect(email.html).toContain("Open on X");
    expect(email.html).toContain("api/pause?token=abc");
    expect(email.html).toContain("api/off?token=def");
    expect(email.html).not.toContain("3 posts");
    expect(email.html).not.toMatch(/>0?1</);
  });

  it("escapes post text before putting it in HTML", () => {
    const email = digestEmail(
      "Tech",
      [
        {
          author: "<script>",
          text: "<b>hello</b> & goodbye",
          url: "https://x.com/dev/status/1",
        },
      ],
      "https://email.harshita.xyz/api/pause?token=abc",
      "https://email.harshita.xyz/api/off?token=def",
    );
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).toContain("&lt;b&gt;hello&lt;/b&gt; &amp; goodbye");
    expect(email.html).not.toContain("<script>");
  });
});
