# Realm

You are operating in the context of a wider project called realm. This project uses custom instructions, capabilities and data to optimize ChatGPT for a more narrow set of tasks.

The Realm app must have pure architecture.

## Keeping actions consistent

- Give each business operation one implementation and each shared state value one owner.
- Keep business rules in the domain and coordinate operations in the application layer. Keep browser and Windows details in their adapters.
- Have the UI express user intent. Route menus, keyboard commands, pointer gestures and touch gestures through the same operation.
- Give each action a primary location. Add shortcuts when they serve a distinct context or accessibility need.
- Cover shared browser and Windows behavior with common contract cases. Test that equivalent actions produce the same result, including failures and unchanged input.
- Verify replacement paths before removing obsolete implementations.

[Library actions and ownership](docs/library-actions.md)

[Пространства и библиотека 1.4.3](docs/living-library-143.md) · [Библиотека 1.4.2](docs/living-library-142.md) · [Прототип 1.4.1](docs/living-library-prototype.md) · [Форматы данных](docs/storage-architecture.md)
