# Top 10 - AI Video Creation App

**Top 10** is an AI-powered video creation workflow application that generates engaging video content using artificial intelligence and automated workflow management.

## 🚀 Features

- **AI-Powered Content Generation**: Generate creative video ideas and scripts using OpenRouter
- **Video Rendering**: Professional video rendering with JSON2Video integration
- **Voice Synthesis**: High-quality voiceover generation with ElevenLabs
- **Workflow Management**: Complete workflow monitoring and control
- **Project Management**: Organize and track video projects efficiently
- **Automation**: Daily auto-generation and batch processing capabilities
- **Real-time Updates**: Live progress tracking and status updates

## 🛠️ Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: Tailwind CSS
- **Backend**: Supabase (Database, Auth, Edge Functions)
- **APIs**: OpenRouter, JSON2Video, ElevenLabs
- **Deployment**: Vite build system

## 📋 Prerequisites

- Node.js 18+ and pnpm
- Supabase account and project
- API keys for:
  - OpenRouter (AI content generation)
  - JSON2Video (video rendering)
  - ElevenLabs (voice synthesis)

## 🚀 Quick Start

1. **Clone the repository:**
   ```bash
   git clone https://github.com/YOUR_USERNAME/top-10-ai-video-app.git
   cd top-10-ai-video-app
   ```

2. **Install dependencies:**
   ```bash
   pnpm install
   ```

3. **Environment Setup:**
   Create a `.env.local` file with your API keys and Supabase credentials.

4. **Run the development server:**
   ```bash
   pnpm dev
   ```

5. **Build for production:**
   ```bash
   pnpm build
   ```

## 🔧 Configuration

### Environment Variables

Create a `.env.local` file with the following variables:

```env
VITE_SUPABASE_URL=your_supabase_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
OPENROUTER_API_KEY=your_openrouter_api_key
JSON2VIDEO_API_KEY=your_json2video_api_key
ELEVENLABS_API_KEY=your_elevenlabs_api_key
```

### Supabase Setup

1. Create a new Supabase project
2. Run the database migrations (SQL files in `/supabase/migrations/`)
3. Deploy edge functions from `/supabase/functions/`

## 📱 Application Structure

```
src/
├── components/          # Reusable UI components
├── contexts/           # React contexts (Auth, Notifications)
├── hooks/             # Custom React hooks
├── lib/               # Utility functions and Supabase client
├── pages/             # Application pages
│   ├── DashboardPage.tsx
│   ├── ProjectsPage.tsx
│   ├── WorkflowPage.tsx
│   ├── AutomationPage.tsx
│   └── SettingsPage.tsx
└── types/             # TypeScript type definitions
```

## 🎯 Core Features

### Dashboard
- Project statistics and overview
- Recent completed videos
- Quick access to generate new ideas

### Projects Management
- Create, edit, and delete video projects
- Track project status and progress
- Manage video URLs and metadata

### Workflow Monitor
- Step-by-step workflow tracking
- Real-time progress monitoring
- Manual workflow controls

### Automation
- Daily auto-generation scheduling
- Batch processing capabilities
- API usage monitoring

### Settings
- API key management
- Voice configuration
- User preferences

## 🔄 Workflow Process

1. **Generate Ideas**: AI creates video topic ideas
2. **Create Script**: Generate intro, outro, and ranking content
3. **Render Video**: JSON2Video creates the final video
4. **Upload**: Optional YouTube upload functionality

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/amazing-feature`
3. Commit your changes: `git commit -m 'Add amazing feature'`
4. Push to the branch: `git push origin feature/amazing-feature`
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- OpenRouter for AI content generation
- JSON2Video for video rendering
- ElevenLabs for voice synthesis
- Supabase for backend infrastructure
- React and the open-source community

## 📞 Support

For support, please open an issue on GitHub or contact the development team.

---

**Built with ❤️ by MiniMax Agent**