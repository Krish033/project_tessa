from pydantic import ValidationError

from shared.schemas.schemas import LLMResponse
from microservices.harness.brain.ltm import LongTermMemoryManager
from shared.utils.format_tool import format_tool_activity

_ltm_manager = LongTermMemoryManager()

DEFAULT_FALLBACK_ANSWER = "This is a hardcoded response: no LLM is configured."


class AgentLoop:
    """Executes the autonomous agent loop."""

    def __init__(self, ctx, llm, executor, max_iterations: int = 10, verbose: bool = True):
        self.ctx = ctx
        self.llm = llm
        self.executor = executor
        self.max_iterations = max_iterations
        self.verbose = verbose
        self.last_context: list[dict[str, str]] = []

    async def run(self, prompt: str) -> str:
        if prompt and (
            not self.ctx.ctx
            or self.ctx.ctx[-1].get("role") != "user"
            or self.ctx.ctx[-1].get("content") != prompt
        ):
            self.ctx.add("user", prompt)

        if not self.llm:
            self.ctx.add("assistant", DEFAULT_FALLBACK_ANSWER)
            return DEFAULT_FALLBACK_ANSWER

        for _ in range(self.max_iterations):
            messages = await self.ctx.build()
            self.last_context = messages

            if hasattr(self.llm, "arun"):
                raw_response = await self.llm.arun(messages)
            else:
                raw_response = self.llm.run(messages)

            try:
                response = LLMResponse.parse(raw_response)
            except ValidationError:
                response = LLMResponse(action="final", answer=raw_response.strip())

            # Store any long-term memories extracted by the model (global for now)
            for fact in response.ltm:
                await _ltm_manager.store_memory("global", fact)

            # Final answer
            if response.is_final:
                self.ctx.add("assistant", response.answer)
                return response.answer

            # Tool execution
            if response.is_tool:
                if self.verbose:
                    print(format_tool_activity(response.tool_name, response.arguments))

                self.ctx.add("assistant", response.format_tool_call())
                try:
                    execution = await self.executor.execute(response.tool_name, response.arguments)
                    result = execution.get("result", execution)
                except Exception as e:
                    result = f"Error: {e}"

                self.ctx.add("output", f"Tool '{response.tool_name}' execution result:\n{result}")

        return "Agent exceeded maximum iterations"
