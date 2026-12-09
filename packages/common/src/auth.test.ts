import { type } from "arktype";
import { describe, expect, it } from "vitest";
import { createUserInput, loginInput, signUpInput } from "@common/auth.ts";
import { validateForm } from "@common/validation.ts";

const validSignUp = {
  firstName: "Jane",
  lastName: "Doe",
  volunteerTypes: ["planter"],
  email: "jane@example.com",
  password: "password123",
  confirmPassword: "password123",
};

describe("loginInput", () => {
  it("accepts a valid email and password", () => {
    const result = loginInput({
      email: "jane@example.com",
      password: "password123",
    });
    expect(result instanceof type.errors).toBe(false);
  });

  it("accepts a short password and leaves it for Firebase to reject", () => {
    const result = loginInput({ email: "jane@example.com", password: "abc" });
    expect(result instanceof type.errors).toBe(false);
  });

  it("rejects a bad email and an empty password", () => {
    const result = loginInput({ email: "jane@doe", password: "" });
    expect(result instanceof type.errors).toBe(true);
  });
});

describe("signUpInput", () => {
  it("accepts matching passwords", () => {
    expect(signUpInput(validSignUp) instanceof type.errors).toBe(false);
  });

  it("keeps spaces in the password confirmation", () => {
    const password = " password123 ";
    const result = signUpInput({
      ...validSignUp,
      password,
      confirmPassword: password,
    });
    expect(result instanceof type.errors).toBe(false);
  });

  it("rejects passwords that do not match", () => {
    const result = signUpInput({
      ...validSignUp,
      confirmPassword: "123password",
    });
    expect(result instanceof type.errors).toBe(true);
  });

  it("reports a password mismatch on confirmPassword", () => {
    const result = validateForm(signUpInput, {
      ...validSignUp,
      confirmPassword: "123password",
    });
    expect(result).toMatchObject({
      ok: false,
      errors: { confirmPassword: "Passwords do not match" },
    });
  });

  it("reports a readable password error without echoing the password", () => {
    const result = validateForm(signUpInput, {
      ...validSignUp,
      password: "weakpass",
      confirmPassword: "weakpass",
    });
    expect(result).toMatchObject({
      ok: false,
      errors: {
        password:
          "Password must be at least 8 characters and include a letter and a number",
      },
    });
  });

  it("rejects a password with no number", () => {
    const result = signUpInput({
      ...validSignUp,
      password: "passwordonly",
      confirmPassword: "passwordonly",
    });
    expect(result instanceof type.errors).toBe(true);
  });

  it("rejects an empty first name", () => {
    const result = signUpInput({ ...validSignUp, firstName: "" });
    expect(result instanceof type.errors).toBe(true);
  });

  it.each(["firstName", "lastName"])(
    "rejects a whitespace-only %s",
    (field) => {
      const result = signUpInput({ ...validSignUp, [field]: "   " });
      expect(result instanceof type.errors).toBe(true);
    },
  );
});

describe("volunteer types at sign-up", () => {
  it.each([[["planter"]], [["pruner"]], [["planter", "pruner"]]])(
    "signUpInput accepts %j",
    (volunteerTypes) => {
      const result = signUpInput({ ...validSignUp, volunteerTypes });
      expect(result instanceof type.errors).toBe(false);
    },
  );

  it.each([[[]], [["admin"]], [undefined]])(
    "signUpInput rejects %j",
    (volunteerTypes) => {
      const result = signUpInput({ ...validSignUp, volunteerTypes });
      expect(result instanceof type.errors).toBe(true);
    },
  );

  it.each([[[]], [["admin"]], [undefined]])(
    "createUserInput rejects %j",
    (volunteerTypes) => {
      const result = createUserInput({
        firstName: "Jane",
        lastName: "Doe",
        volunteerTypes,
      });
      expect(result instanceof type.errors).toBe(true);
    },
  );

  it.each([
    ["signUpInput", () => signUpInput({ ...validSignUp, role: "admin" })],
    [
      "createUserInput",
      () =>
        createUserInput({
          firstName: "Jane",
          lastName: "Doe",
          volunteerTypes: ["planter"],
          role: "admin",
        }),
    ],
  ])("%s drops a role sent by the client", (_name, parse) => {
    expect(parse()).not.toHaveProperty("role");
  });
});

describe("createUserInput", () => {
  it("accepts a first and last name", () => {
    const result = createUserInput({
      firstName: "Jane",
      lastName: "Doe",
      volunteerTypes: ["pruner"],
    });
    expect(result instanceof type.errors).toBe(false);
  });

  it("rejects an empty first name", () => {
    const result = createUserInput({
      firstName: "",
      lastName: "Doe",
      volunteerTypes: ["pruner"],
    });
    expect(result instanceof type.errors).toBe(true);
  });

  it.each(["firstName", "lastName"])(
    "rejects a whitespace-only %s",
    (field) => {
      const result = createUserInput({
        firstName: "Jane",
        lastName: "Doe",
        volunteerTypes: ["pruner"],
        [field]: "   ",
      });
      expect(result instanceof type.errors).toBe(true);
    },
  );
});
