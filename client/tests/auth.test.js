import React from "react";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { renderWithRouter } from "../src/test-utils";
import { api } from "../src/services/api";
import Login from "../src/pages/login";
import Signup from "../src/pages/signup";

jest.mock("../src/services/api", () => ({
  api: {
    login: jest.fn(),
    signup: jest.fn(),
  },
}));

const renderLoginFlow = () =>
  renderWithRouter(
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/dashboard" element={<h1>Dashboard destination</h1>} />
    </Routes>,
    { route: "/login" }
  );

const renderSignupFlow = () =>
  renderWithRouter(
    <Routes>
      <Route path="/signup" element={<Signup />} />
      <Route path="/login" element={<h1>Login destination</h1>} />
    </Routes>,
    { route: "/signup" }
  );

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
});

test("login form shows required email and password fields", () => {
  renderLoginFlow();

  expect(screen.getByRole("heading", { name: "Welcome Back" })).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Enter your email")).toBeRequired();
  expect(screen.getByPlaceholderText("Enter your password")).toBeRequired();
});

test("signup form shows required name, email, and password fields", () => {
  renderSignupFlow();

  expect(screen.getByRole("heading", { name: "Create Account" })).toBeInTheDocument();
  expect(screen.getByPlaceholderText("Enter your full name")).toBeRequired();
  expect(screen.getByPlaceholderText("Enter your email")).toBeRequired();
  expect(screen.getByPlaceholderText("Create your password")).toBeRequired();
});

test("login does not submit when required fields are empty", async () => {
  renderLoginFlow();

  expect(api.login).not.toHaveBeenCalled();
  expect(screen.getByPlaceholderText("Enter your email")).toBeInvalid();
  expect(screen.getByPlaceholderText("Enter your password")).toBeInvalid();
});

test("signup does not submit when required fields are empty", async () => {
  renderSignupFlow();

  expect(api.signup).not.toHaveBeenCalled();
  expect(screen.getByPlaceholderText("Enter your full name")).toBeInvalid();
  expect(screen.getByPlaceholderText("Enter your email")).toBeInvalid();
  expect(screen.getByPlaceholderText("Create your password")).toBeInvalid();
});

test("successful login stores the session and navigates to the dashboard", async () => {
  api.login.mockResolvedValue({
    token: "test-token",
    user: { id: "1", name: "Sam", email: "sam@example.com" },
  });
  renderLoginFlow();

  await userEvent.type(screen.getByPlaceholderText("Enter your email"), "sam@example.com");
  await userEvent.type(screen.getByPlaceholderText("Enter your password"), "correct-password");
  await userEvent.click(screen.getByRole("button", { name: "Login" }));

  expect(await screen.findByRole("heading", { name: "Dashboard destination" })).toBeInTheDocument();
  expect(api.login).toHaveBeenCalledWith({
    email: "sam@example.com",
    password: "correct-password",
  });
  expect(localStorage.getItem("token")).toBe("test-token");
  expect(JSON.parse(localStorage.getItem("user"))).toEqual({
    id: "1",
    name: "Sam",
    email: "sam@example.com",
  });
});

test("failed login shows the API error", async () => {
  api.login.mockRejectedValue(new Error("Invalid email or password"));
  renderLoginFlow();

  await userEvent.type(screen.getByPlaceholderText("Enter your email"), "sam@example.com");
  await userEvent.type(screen.getByPlaceholderText("Enter your password"), "wrong-password");
  await userEvent.click(screen.getByRole("button", { name: "Login" }));

  expect(await screen.findByText("Invalid email or password")).toBeInTheDocument();
});

test("successful signup confirms creation and navigates to login", async () => {
  jest.useFakeTimers();
  api.signup.mockResolvedValue({ message: "Account created successfully" });
  renderSignupFlow();

  await userEvent.type(screen.getByPlaceholderText("Enter your full name"), "Sam Example");
  await userEvent.type(screen.getByPlaceholderText("Enter your email"), "sam@example.com");
  await userEvent.type(screen.getByPlaceholderText("Create your password"), "correct-password");
  await userEvent.click(screen.getByRole("button", { name: "Create Account" }));

  expect(await screen.findByText("Account created successfully!")).toBeInTheDocument();
  expect(api.signup).toHaveBeenCalledWith({
    name: "Sam Example",
    email: "sam@example.com",
    password: "correct-password",
  });

  await act(async () => {
    jest.advanceTimersByTime(1000);
  });
  expect(screen.getByRole("heading", { name: "Login destination" })).toBeInTheDocument();
  jest.useRealTimers();
});

test("failed signup shows the API error", async () => {
  api.signup.mockRejectedValue(new Error("Email already registered"));
  renderSignupFlow();

  await userEvent.type(screen.getByPlaceholderText("Enter your full name"), "Sam Example");
  await userEvent.type(screen.getByPlaceholderText("Enter your email"), "sam@example.com");
  await userEvent.type(screen.getByPlaceholderText("Create your password"), "correct-password");
  await userEvent.click(screen.getByRole("button", { name: "Create Account" }));

  expect(await screen.findByText("Email already registered")).toBeInTheDocument();
});
