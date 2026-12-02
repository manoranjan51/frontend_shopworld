import React, {useEffect, useRef, useState} from "react";
import {apiRequest} from "../api";
import {AuthContext} from "../context/AuthContext";

const WELCOME_MESSAGE = "Hello! Welcome to ShopWorld. I'm your AI shopping assistant. How can I help you today?";
const QUICK_REPLIES = [
  {label: "Track My Order", message: "Where is my order? Please show my recent orders."},
  {label: "Payment Issues", message: "Can you check the payment status for my recent order?"},
  {label: "Return & Refund", message: "What is ShopWorld's return policy and can I check refund status?"},
  {label: "Product Information", message: "Can you help me find a product?"},
  {label: "Contact Support", message: "How can I contact ShopWorld support?"},
];

const createMessage = (role, content) => ({
  id: `${Date.now()}-${Math.random()}`,
  role,
  content,
  createdAt: new Date(),
});

const SupportChatbot = () => {
  const {user} = React.useContext(AuthContext);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState(() => [createMessage("assistant", WELCOME_MESSAGE)]);
  const [conversationContext, setConversationContext] = useState({
    activeOrderReference: "",
    activeOrderId: "",
  });
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const sendingRef = useRef(false);
  const inputRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    setMessages([createMessage("assistant", WELCOME_MESSAGE)]);
    setConversationContext({activeOrderReference: "", activeOrderId: ""});
  }, [user?._id]);

  useEffect(() => {
    if (isOpen) inputRef.current?.focus();
    messagesEndRef.current?.scrollIntoView({behavior: "smooth", block: "end"});
  }, [isOpen, isLoading, messages]);

  const sendMessage = async (value) => {
    const content = value.trim();
    if (!content || sendingRef.current) return;

    sendingRef.current = true;
    setIsLoading(true);
    setInput("");
    const nextMessages = [...messages, createMessage("user", content)];
    setMessages(nextMessages);
    const conversation = nextMessages.slice(-12).map(({role, content: messageContent}) => ({
      role,
      content: messageContent.slice(0, 1200),
    }));

    try {
      const result = await apiRequest("/chatbot", {
        method: "POST",
        token: user?.token,
        body: {messages: conversation, context: conversationContext},
      });
      if (typeof result?.reply !== "string" || !result.reply.trim()) {
        throw new Error("The support assistant returned an unexpected response.");
      }
      if (result.context && typeof result.context === "object") {
        setConversationContext({
          activeOrderReference: typeof result.context.activeOrderReference === "string"
            ? result.context.activeOrderReference
            : "",
          activeOrderId: typeof result.context.activeOrderId === "string"
            ? result.context.activeOrderId
            : "",
        });
      }
      setMessages((current) => [...current, createMessage("assistant", result.reply.trim())]);
    } catch {
      setMessages((current) => [...current, createMessage(
        "assistant",
        "I'm sorry, I can't reach support services right now. Please try again or email support@shopworld.com.",
      )]);
    } finally {
      sendingRef.current = false;
      setIsLoading(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="support-chat-widget">
      <section
        className={`support-chat-panel${isOpen ? " is-open" : ""}`}
        id="shopworld-support-chat"
        role="dialog"
        aria-label="ShopWorld AI support"
        aria-hidden={!isOpen}
      >
        <header className="support-chat-header">
          <span className="support-chat-brand-mark" aria-hidden="true">✳</span>
          <div className="support-chat-heading">
            <strong>ShopWorld Assistant</strong>
            <span><i aria-hidden="true" /> Here to help</span>
          </div>
          <button
            type="button"
            className="support-chat-close"
            onClick={() => setIsOpen(false)}
            aria-label="Close support chat"
            tabIndex={isOpen ? 0 : -1}
          >
            ×
          </button>
        </header>

        <div className="support-chat-messages" aria-live="polite">
          {messages.map((message) => (
            <div className={`support-chat-message support-chat-message-${message.role}`} key={message.id}>
              <p>{message.content}</p>
              <time dateTime={message.createdAt.toISOString()}>
                {message.createdAt.toLocaleTimeString([], {hour: "numeric", minute: "2-digit"})}
              </time>
            </div>
          ))}
          {messages.length === 1 && !isLoading && (
            <div className="support-chat-quick-replies" aria-label="Quick questions">
              {QUICK_REPLIES.map((reply) => (
                <button type="button" key={reply.label} onClick={() => sendMessage(reply.message)}>
                  {reply.label}
                </button>
              ))}
            </div>
          )}
          {isLoading && (
            <div className="support-chat-message support-chat-message-assistant support-chat-typing" role="status" aria-label="Assistant is typing">
              <span /><span /><span />
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <form className="support-chat-form" onSubmit={handleSubmit}>
          <input
            ref={inputRef}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            placeholder="Ask us anything..."
            aria-label="Message ShopWorld support"
            maxLength={1200}
            disabled={isLoading}
          />
          <button type="submit" disabled={isLoading || !input.trim()} aria-label="Send message">
            <span aria-hidden="true">↑</span>
          </button>
        </form>
        <p className="support-chat-footnote">For account-specific help, we only access your own ShopWorld orders.</p>
      </section>

      <button
        type="button"
        className={`support-chat-toggle${isOpen ? " is-open" : ""}`}
        onClick={() => setIsOpen((open) => !open)}
        aria-label={isOpen ? "Close ShopWorld support chat" : "Open ShopWorld support chat"}
        aria-expanded={isOpen}
        aria-controls="shopworld-support-chat"
      >
        {isOpen ? (
          <span aria-hidden="true">×</span>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24">
            <path d="M4.5 5.75A2.75 2.75 0 0 1 7.25 3h9.5a2.75 2.75 0 0 1 2.75 2.75v6.5A2.75 2.75 0 0 1 16.75 15H10l-4.5 3.5V15a2.75 2.75 0 0 1-1-2.1z" />
            <path d="M8 8h8M8 11h5" />
          </svg>
        )}
      </button>
    </div>
  );
};

export default SupportChatbot;
