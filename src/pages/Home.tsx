import { useState, useEffect, useRef } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Search,
  Send,
  Copy,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Sparkles,
  Loader2,
  AlertCircle,
  RotateCcw
} from 'lucide-react'
import { callAIAgent } from '@/utils/aiAgent'
import type { NormalizedAgentResponse } from '@/utils/aiAgent'
import { cn } from '@/lib/utils'

// Agent Configuration
const AGENT_ID = "695fba8d5e0239738a8362a5"
const RAG_ID = "695fba7a06f3c179e67564de"

// Types
interface Citation {
  number: number
  text: string
  source?: string
  page?: string
}

interface ParsedResponse {
  answer: string
  citations: Citation[]
  sources: { text: string; source?: string; page?: string }[]
}

interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  parsedResponse?: ParsedResponse
  timestamp: string
  error?: boolean
}

// Inline Components
function EmptyState({ onSuggestedQuery }: { onSuggestedQuery: (query: string) => void }) {
  const suggestions = [
    "What are the main findings in my documents?",
    "Summarize the key insights",
    "What methodologies are discussed?",
    "List the primary conclusions"
  ]

  return (
    <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
      <div className="w-16 h-16 rounded-full bg-blue-500/10 flex items-center justify-center mb-6">
        <Sparkles className="w-8 h-8 text-blue-500" />
      </div>
      <h2 className="text-2xl font-semibold text-white mb-2">Ask anything about your documents</h2>
      <p className="text-gray-400 mb-8 max-w-md">
        Search your knowledge base with natural language queries and get AI-powered answers with citations
      </p>
      <div className="flex flex-col gap-2 w-full max-w-md">
        <p className="text-sm text-gray-500 mb-2">Try asking:</p>
        {suggestions.map((suggestion, i) => (
          <Button
            key={i}
            variant="outline"
            className="bg-gray-800/50 border-gray-700 hover:bg-gray-700 hover:border-blue-500 text-left justify-start text-gray-300"
            onClick={() => onSuggestedQuery(suggestion)}
          >
            <Search className="w-4 h-4 mr-2 text-blue-500" />
            {suggestion}
          </Button>
        ))}
      </div>
    </div>
  )
}

function LoadingSkeleton() {
  return (
    <Card className="bg-gray-800/50 border-gray-700">
      <CardHeader>
        <Skeleton className="h-4 w-24 bg-gray-700" />
      </CardHeader>
      <CardContent className="space-y-3">
        <Skeleton className="h-4 w-full bg-gray-700" />
        <Skeleton className="h-4 w-full bg-gray-700" />
        <Skeleton className="h-4 w-3/4 bg-gray-700" />
        <div className="flex gap-2 mt-4">
          <Skeleton className="h-6 w-16 bg-gray-700" />
          <Skeleton className="h-6 w-16 bg-gray-700" />
        </div>
      </CardContent>
    </Card>
  )
}

function SourceCard({ source, index }: { source: { text: string; source?: string; page?: string }; index: number }) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <div className="border border-gray-700 rounded-lg bg-gray-800/30 overflow-hidden">
        <CollapsibleTrigger className="w-full px-4 py-3 flex items-center justify-between hover:bg-gray-700/30 transition-colors">
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="bg-blue-500/10 text-blue-400 border-blue-500/30">
              {index}
            </Badge>
            <div className="text-left">
              <p className="text-sm font-medium text-gray-200">
                {source.source || `Source ${index}`}
              </p>
              {source.page && (
                <p className="text-xs text-gray-500">Page {source.page}</p>
              )}
            </div>
          </div>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-gray-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-gray-400" />
          )}
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-4 py-3 border-t border-gray-700">
            <p className="text-sm text-gray-300 leading-relaxed">{source.text}</p>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  )
}

function MessageBubble({ message, onCitationClick }: { message: Message; onCitationClick: (citation: Citation) => void }) {
  const [copied, setCopied] = useState(false)

  const handleCopy = () => {
    if (message.parsedResponse) {
      navigator.clipboard.writeText(message.parsedResponse.answer)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
  }

  if (message.role === 'user') {
    return (
      <div className="flex justify-end mb-6">
        <div className="bg-blue-600/20 border border-blue-500/30 rounded-2xl px-4 py-3 max-w-[80%]">
          <p className="text-gray-200">{message.content}</p>
        </div>
      </div>
    )
  }

  if (message.error) {
    return (
      <div className="mb-6">
        <Card className="bg-red-900/20 border-red-500/30">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-400 mt-0.5" />
              <div>
                <p className="text-red-300 font-medium mb-1">Error</p>
                <p className="text-gray-300">{message.content}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  const parsed = message.parsedResponse

  return (
    <div className="mb-6">
      <Card className="bg-gray-800/50 border-gray-700">
        <CardHeader className="pb-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-blue-500/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-blue-500" />
              </div>
              <CardTitle className="text-white text-base">AI Answer</CardTitle>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleCopy}
              className="text-gray-400 hover:text-gray-200"
            >
              {copied ? (
                <CheckCircle className="w-4 h-4" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {parsed ? (
            <>
              <div className="prose prose-invert max-w-none mb-4">
                <p className="text-gray-200 leading-relaxed whitespace-pre-wrap">
                  {parsed.answer.split(/(\[\d+\])/).map((part, i) => {
                    const match = part.match(/\[(\d+)\]/)
                    if (match) {
                      const num = parseInt(match[1])
                      const citation = parsed.citations.find(c => c.number === num)
                      return (
                        <button
                          key={i}
                          onClick={() => citation && onCitationClick(citation)}
                          className="inline-flex items-center mx-0.5 px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 hover:bg-blue-500/30 transition-colors text-xs font-medium"
                        >
                          {num}
                        </button>
                      )
                    }
                    return <span key={i}>{part}</span>
                  })}
                </p>
              </div>

              {parsed.sources.length > 0 && (
                <>
                  <Separator className="my-4 bg-gray-700" />
                  <div>
                    <div className="flex items-center gap-2 mb-3">
                      <FileText className="w-4 h-4 text-gray-400" />
                      <h4 className="text-sm font-semibold text-gray-300">Sources</h4>
                      <Badge variant="outline" className="ml-auto bg-gray-700/50 text-gray-400 border-gray-600">
                        {parsed.sources.length}
                      </Badge>
                    </div>
                    <div className="space-y-2">
                      {parsed.sources.map((source, i) => (
                        <SourceCard key={i} source={source} index={i + 1} />
                      ))}
                    </div>
                  </div>
                </>
              )}
            </>
          ) : (
            <p className="text-gray-200 leading-relaxed whitespace-pre-wrap">{message.content}</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Main Component
export default function Home() {
  const [messages, setMessages] = useState<Message[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [sessionId] = useState(`session-${Date.now()}`)
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [messages, loading])

  const parseResponse = (text: string): ParsedResponse => {
    // Extract sources section
    const sourcesMatch = text.match(/(?:^|\n)(?:Sources?|References?):\s*\n([\s\S]*?)$/i)
    const sources: { text: string; source?: string; page?: string }[] = []
    let answer = text

    if (sourcesMatch) {
      answer = text.substring(0, sourcesMatch.index).trim()
      const sourcesText = sourcesMatch[1]
      const sourceLines = sourcesText.split('\n').filter(line => line.trim())

      sourceLines.forEach(line => {
        // Parse format: [Source 1] filename.pdf, Page 15
        const match = line.match(/\[Source\s+(\d+)\]\s*(.+?)(?:,\s*Page\s+(\d+))?$/i)
        if (match) {
          sources.push({
            text: line,
            source: match[2]?.trim(),
            page: match[3]
          })
        } else if (line.trim().startsWith('[')) {
          sources.push({ text: line.trim() })
        }
      })
    }

    // Extract inline citations
    const citations: Citation[] = []
    const citationMatches = answer.matchAll(/\[(?:Source\s+)?(\d+)\]/gi)
    for (const match of citationMatches) {
      const num = parseInt(match[1])
      if (!citations.find(c => c.number === num)) {
        const source = sources[num - 1]
        citations.push({
          number: num,
          text: source?.text || `Source ${num}`,
          source: source?.source,
          page: source?.page
        })
      }
    }

    return { answer, citations, sources }
  }

  const handleSearch = async (query: string = input) => {
    if (!query.trim() || loading) return

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: query.trim(),
      timestamp: new Date().toISOString()
    }

    setMessages(prev => [...prev, userMessage])
    setInput('')
    setLoading(true)

    try {
      const result = await callAIAgent(
        query.trim(),
        AGENT_ID,
        { session_id: sessionId }
      )

      if (result.success && result.response.status === 'success') {
        const responseText = result.response.result?.response ||
                           result.response.message ||
                           JSON.stringify(result.response.result)

        const parsed = parseResponse(responseText)

        const assistantMessage: Message = {
          id: `assistant-${Date.now()}`,
          role: 'assistant',
          content: responseText,
          parsedResponse: parsed,
          timestamp: new Date().toISOString()
        }

        setMessages(prev => [...prev, assistantMessage])
      } else {
        const errorMessage: Message = {
          id: `error-${Date.now()}`,
          role: 'assistant',
          content: result.response.message || result.error || 'Failed to get response',
          timestamp: new Date().toISOString(),
          error: true
        }
        setMessages(prev => [...prev, errorMessage])
      }
    } catch (error) {
      const errorMessage: Message = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: error instanceof Error ? error.message : 'An unexpected error occurred',
        timestamp: new Date().toISOString(),
        error: true
      }
      setMessages(prev => [...prev, errorMessage])
    } finally {
      setLoading(false)
    }
  }

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSearch()
    }
  }

  const handleNewSearch = () => {
    setMessages([])
    setInput('')
    inputRef.current?.focus()
  }

  const handleCitationClick = (citation: Citation) => {
    console.log('Citation clicked:', citation)
  }

  const handleSuggestedQuery = (query: string) => {
    setInput(query)
    handleSearch(query)
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-950 via-gray-900 to-gray-950">
      {/* Header */}
      <header className="sticky top-0 z-10 bg-gray-900/80 backdrop-blur-md border-b border-gray-800">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center">
              <Search className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">Knowledge Search</h1>
              <p className="text-xs text-gray-500">AI-Powered Document Search</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Badge variant="outline" className="bg-gray-800 text-gray-300 border-gray-700">
              <FileText className="w-3 h-3 mr-1" />
              {RAG_ID.substring(0, 8)}...
            </Badge>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={handleNewSearch}
                className="text-gray-400 hover:text-white"
              >
                <RotateCcw className="w-4 h-4 mr-2" />
                New Search
              </Button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        <ScrollArea ref={scrollRef} className="h-[calc(100vh-240px)]">
          {messages.length === 0 && !loading ? (
            <EmptyState onSuggestedQuery={handleSuggestedQuery} />
          ) : (
            <div className="space-y-6 pb-6">
              {messages.map(message => (
                <MessageBubble
                  key={message.id}
                  message={message}
                  onCitationClick={handleCitationClick}
                />
              ))}
              {loading && <LoadingSkeleton />}
            </div>
          )}
        </ScrollArea>

        {/* Search Input */}
        <div className="mt-6">
          <div className="relative">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500" />
                <Input
                  ref={inputRef}
                  type="text"
                  placeholder="Ask anything about your documents..."
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={handleKeyPress}
                  disabled={loading}
                  className={cn(
                    "h-14 pl-12 pr-4 bg-gray-800/80 border-gray-700 text-white",
                    "placeholder:text-gray-500",
                    "focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20",
                    "disabled:opacity-50 disabled:cursor-not-allowed",
                    "transition-all duration-200"
                  )}
                />
              </div>
              <Button
                onClick={() => handleSearch()}
                disabled={loading || !input.trim()}
                size="lg"
                className={cn(
                  "h-14 px-6 bg-blue-600 hover:bg-blue-700",
                  "disabled:opacity-50 disabled:cursor-not-allowed",
                  "transition-all duration-200"
                )}
              >
                {loading ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <>
                    <Send className="w-5 h-5 mr-2" />
                    Search
                  </>
                )}
              </Button>
            </div>
          </div>

          {messages.length > 0 && !loading && (
            <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
              <CheckCircle className="w-4 h-4" />
              <span>Session active - follow-up questions will maintain context</span>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
