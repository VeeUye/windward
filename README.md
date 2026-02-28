# Windward

Adaptive Recovery Engine - A Next.js 15 PWA for intelligent workout tracking and overtraining prevention.

## Overview

Windward monitors workout intensity discrepancies to prevent overtraining by comparing intended workout intensity against actual perceived exertion (RPE). The system detects drift events and implements protective measures when overtraining patterns emerge.

## Core Features

### Drift Detection
- Compare intended intensity (Low/High) vs actual RPE (1-10 scale)
- Automatic drift event detection and tracking
- Bio-failure pattern identification (3+ drift events in 7 days)
- 48-hour high-intensity lockout for recovery protection

### Offline-First Architecture
- IndexedDB for local data persistence
- Background sync for cloud synchronization
- Full functionality without network connectivity
- Automatic sync when connection restored

### Observability
- Sentry integration for drift event monitoring
- Bio-failure alerts and pattern tracking
- Comprehensive error logging and debugging

## Tech Stack

- **Framework:** Next.js 15
- **Language:** TypeScript
- **Storage:** IndexedDB (local), Cloud Database (sync)
- **Testing:** Vitest, React Testing Library, fast-check (PBT)
- **Monitoring:** Sentry
- **PWA:** Service Workers, Background Sync API

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Run tests
npm test

# Build for production
npm run build
```

## Project Structure

```
windward/
├── .kiro/specs/drift-detection/  # Feature specifications
│   ├── requirements.md            # User stories and acceptance criteria
│   ├── design.md                  # System design and architecture
│   ├── tasks.md                   # Implementation task list
│   └── rules.md                   # Development rules and security
├── src/
│   ├── lib/drift/                 # Drift detection logic
│   ├── app/                       # Next.js app directory
│   └── components/                # React components
└── tests/                         # Test files
```

## Development

This project follows Strict Behavioral TDD with property-based testing. See `.kiro/specs/drift-detection/rules.md` for complete development guidelines.

### Commit Convention

Follow Conventional Commits format:
- `feat:` - New features
- `fix:` - Bug fixes
- `refactor:` - Code refactoring
- `style:` - UI/visual changes
- `test:` - Test updates
- `chore:` - Maintenance tasks
- `docs:` - Documentation

## Security

All code must comply with security requirements in `.kiro/specs/drift-detection/rules.md`, including:
- Input validation and sanitization
- Authentication and authorization
- Rate limiting
- PII protection in logs and monitoring

## License

[License TBD]
