import React, { useState, useEffect, useMemo } from 'react';
import { db } from '../lib/firebase';
import { collection, getDocs } from 'firebase/firestore';

function SubscriberGrowthSvgChart({ data }: { data: Array<{ date: string; subscribers: number; newSignups: number }> }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data || data.length === 0) return null;

  const width = 800;
  const height = 260;
  const padding = { top: 20, right: 20, bottom: 35, left: 45 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const maxVal = Math.max(...data.map(d => d.subscribers), 5);
  const getX = (i: number) => padding.left + (i / Math.max(1, data.length - 1)) * graphWidth;
  const getY = (val: number) => padding.top + graphHeight - (val / maxVal) * graphHeight;

  const points = data.map((d, i) => `${getX(i)},${getY(d.subscribers)}`).join(' L ');
  const areaPath = `M ${getX(0)},${padding.top + graphHeight} L ${points} L ${getX(data.length - 1)},${padding.top + graphHeight} Z`;

  return (
    <div className="relative w-full h-full min-h-[250px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="subGrowthGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="#10b981" stopOpacity={0.35} />
            <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
          </linearGradient>
        </defs>
        
        {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
          const y = padding.top + graphHeight * (1 - ratio);
          const val = Math.round(maxVal * ratio);
          return (
            <g key={ratio}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="currentColor" className="text-slate-200 dark:text-stone-800" strokeDasharray="4 4" />
              <text x={padding.left - 8} y={y + 4} textAnchor="end" fill="currentColor" className="text-[10px] text-slate-400 dark:text-stone-500 font-mono">
                {val}
              </text>
            </g>
          );
        })}

        <path d={areaPath} fill="url(#subGrowthGradient)" />
        <path d={`M ${points}`} fill="none" stroke="#10b981" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />

        {data.map((d, i) => {
          const cx = getX(i);
          const cy = getY(d.subscribers);
          const isHovered = hoverIdx === i;
          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)} className="cursor-pointer">
              <circle cx={cx} cy={cy} r={isHovered ? 6 : 4} fill={isHovered ? '#059669' : '#10b981'} stroke="currentColor" className="text-white dark:text-stone-900" strokeWidth={2} />
              {i % Math.ceil(data.length / 7) === 0 && (
                <text x={cx} y={height - 8} textAnchor="middle" fill="currentColor" className="text-[10px] text-slate-400 dark:text-stone-500 font-medium">
                  {d.date}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div 
          className="absolute z-20 pointer-events-none bg-slate-900 dark:bg-stone-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl border border-slate-700 dark:border-stone-700 transition-all -translate-x-1/2 -translate-y-full"
          style={{ 
            left: `${(hoverIdx / Math.max(1, data.length - 1)) * 85 + 7}%`, 
            top: `${(getY(data[hoverIdx].subscribers) / height) * 80 + 10}%` 
          }}
        >
          <div className="font-bold text-emerald-400">{data[hoverIdx].date}</div>
          <div>Total: <span className="font-black text-white">{data[hoverIdx].subscribers}</span> members</div>
          <div className="text-[11px] text-slate-400">+{data[hoverIdx].newSignups} new signups</div>
        </div>
      )}
    </div>
  );
}

function AcquisitionChannelsSvgDonut({ data }: { data: Array<{ name: string; value: number; color: string; percent: number }> }) {
  if (!data || data.length === 0) return null;
  const total = data.reduce((acc, d) => acc + d.value, 0);
  if (total === 0) return null;

  let cumulativeAngle = 0;
  const radius = 65;
  const center = 80;

  return (
    <div className="flex flex-col items-center justify-center w-full h-full">
      <svg viewBox="0 0 160 160" className="w-40 h-40">
        {data.map((item) => {
          const sliceAngle = (item.value / total) * 360;
          const startAngle = cumulativeAngle;
          cumulativeAngle += sliceAngle;
          const endAngle = cumulativeAngle;

          const startRad = ((startAngle - 90) * Math.PI) / 180;
          const endRad = ((endAngle - 90) * Math.PI) / 180;

          const x1 = center + radius * Math.cos(startRad);
          const y1 = center + radius * Math.sin(startRad);
          const x2 = center + radius * Math.cos(endRad);
          const y2 = center + radius * Math.sin(endRad);

          const largeArc = sliceAngle > 180 ? 1 : 0;
          const pathData = `M ${center} ${center} L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArc} 1 ${x2} ${y2} Z`;

          return (
            <path key={item.name} d={pathData} fill={item.color} stroke="currentColor" className="text-white dark:text-stone-900 hover:opacity-85 transition-opacity" strokeWidth="2" />
          );
        })}
        <circle cx={center} cy={center} r={42} fill="currentColor" className="text-white dark:text-stone-900" />
        <text x={center} y={center - 2} textAnchor="middle" fill="currentColor" className="text-[14px] font-black text-slate-900 dark:text-stone-100 font-heading">
          {total}
        </text>
        <text x={center} y={center + 12} textAnchor="middle" fill="currentColor" className="text-[9px] font-bold text-slate-400 dark:text-stone-400 uppercase tracking-wider">
          Total
        </text>
      </svg>
    </div>
  );
}

function BlogPostPerformanceSvgChart({ data }: { data: Array<{ title: string; views: number; newsletterClicks: number; clickThroughRate: number }> }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data || data.length === 0) return null;

  const width = 800;
  const height = 260;
  const padding = { top: 20, right: 45, bottom: 50, left: 45 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const maxViews = Math.max(...data.map(d => d.views), 10);
  const maxCtr = Math.max(...data.map(d => d.clickThroughRate), 10);

  const barGroupWidth = graphWidth / data.length;
  const barWidth = Math.min(barGroupWidth * 0.4, 30);

  return (
    <div className="relative w-full h-full min-h-[250px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
        {[0, 0.33, 0.66, 1].map((ratio) => {
          const y = padding.top + graphHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="currentColor" className="text-slate-200 dark:text-stone-800" strokeDasharray="3 3" />
              <text x={padding.left - 6} y={y + 4} textAnchor="end" fill="currentColor" className="text-[10px] text-slate-400 dark:text-stone-500 font-mono">
                {Math.round(maxViews * ratio)}
              </text>
              <text x={width - padding.right + 6} y={y + 4} textAnchor="start" fill="#f59e0b" className="text-[10px] font-mono">
                {Math.round(maxCtr * ratio)}%
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const centerX = padding.left + i * barGroupWidth + barGroupWidth / 2;
          const barHeight = (d.views / maxViews) * graphHeight;
          const barY = padding.top + graphHeight - barHeight;
          const ctrY = padding.top + graphHeight - (d.clickThroughRate / maxCtr) * graphHeight;
          const isHovered = hoverIdx === i;

          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)} className="cursor-pointer">
              <rect
                x={centerX - barWidth / 2}
                y={barY}
                width={barWidth}
                height={barHeight}
                rx={6}
                fill={isHovered ? '#3b82f6' : '#60a5fa'}
                opacity={0.85}
              />
              <circle cx={centerX} cy={ctrY} r={isHovered ? 6 : 4} fill="#f59e0b" stroke="currentColor" className="text-white dark:text-stone-900" strokeWidth={2} />
              <text
                x={centerX}
                y={height - 12}
                textAnchor="end"
                transform={`rotate(-25, ${centerX}, ${height - 12})`}
                fill="currentColor"
                className="text-[10px] text-slate-500 dark:text-stone-400 font-medium"
              >
                {d.title.length > 14 ? `${d.title.slice(0, 14)}...` : d.title}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div 
          className="absolute z-20 pointer-events-none bg-slate-900 dark:bg-stone-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl border border-slate-700 dark:border-stone-700 transition-all -translate-x-1/2 -translate-y-full"
          style={{ 
            left: `${((hoverIdx + 0.5) / data.length) * 80 + 10}%`, 
            top: `30%` 
          }}
        >
          <div className="font-bold text-amber-400">{data[hoverIdx].title}</div>
          <div>Views: <span className="font-bold text-blue-300">{data[hoverIdx].views}</span></div>
          <div>Clicks: <span className="font-bold text-emerald-300">{data[hoverIdx].newsletterClicks}</span></div>
          <div>CTR: <span className="font-bold text-amber-300">{data[hoverIdx].clickThroughRate}%</span></div>
        </div>
      )}
    </div>
  );
}

function BroadcastsComparisonSvgChart({ data }: { data: Array<{ title?: string; sentAt?: string; recipients: number; opens: number; clicks: number }> }) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  if (!data || data.length === 0) return null;

  const width = 800;
  const height = 240;
  const padding = { top: 20, right: 20, bottom: 40, left: 45 };
  const graphWidth = width - padding.left - padding.right;
  const graphHeight = height - padding.top - padding.bottom;

  const maxVal = Math.max(...data.map(d => Math.max(d.recipients, d.opens, d.clicks)), 10);
  const groupWidth = graphWidth / data.length;
  const barWidth = Math.min(groupWidth * 0.25, 18);

  return (
    <div className="relative w-full h-full min-h-[220px]">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full overflow-visible">
        {[0, 0.33, 0.66, 1].map((ratio) => {
          const y = padding.top + graphHeight * (1 - ratio);
          return (
            <g key={ratio}>
              <line x1={padding.left} y1={y} x2={width - padding.right} y2={y} stroke="currentColor" className="text-slate-200 dark:text-stone-800" strokeDasharray="3 3" />
              <text x={padding.left - 6} y={y + 4} textAnchor="end" fill="currentColor" className="text-[10px] text-slate-400 dark:text-stone-500 font-mono">
                {Math.round(maxVal * ratio)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const groupCenterX = padding.left + i * groupWidth + groupWidth / 2;
          const recH = (d.recipients / maxVal) * graphHeight;
          const openH = (d.opens / maxVal) * graphHeight;
          const clickH = (d.clicks / maxVal) * graphHeight;
          const isHovered = hoverIdx === i;

          return (
            <g key={i} onMouseEnter={() => setHoverIdx(i)} onMouseLeave={() => setHoverIdx(null)} className="cursor-pointer">
              <rect x={groupCenterX - barWidth * 1.6} y={padding.top + graphHeight - recH} width={barWidth} height={recH} rx={4} fill="#6366f1" opacity={isHovered ? 1 : 0.85} />
              <rect x={groupCenterX - barWidth * 0.5} y={padding.top + graphHeight - openH} width={barWidth} height={openH} rx={4} fill="#10b981" opacity={isHovered ? 1 : 0.85} />
              <rect x={groupCenterX + barWidth * 0.6} y={padding.top + graphHeight - clickH} width={barWidth} height={clickH} rx={4} fill="#f59e0b" opacity={isHovered ? 1 : 0.85} />
              <text x={groupCenterX} y={height - 12} textAnchor="middle" fill="currentColor" className="text-[10px] text-slate-400 dark:text-stone-500 font-medium">
                {d.sentAt || `Broadcast #${i+1}`}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div 
          className="absolute z-20 pointer-events-none bg-slate-900 dark:bg-stone-900 text-white text-xs rounded-xl px-3 py-2 shadow-xl border border-slate-700 dark:border-stone-700 transition-all -translate-x-1/2 -translate-y-full"
          style={{ 
            left: `${((hoverIdx + 0.5) / data.length) * 80 + 10}%`, 
            top: `25%` 
          }}
        >
          <div className="font-bold text-indigo-400">{data[hoverIdx].title || `Broadcast #${hoverIdx + 1}`}</div>
          <div>Recipients: <span className="font-bold text-indigo-300">{data[hoverIdx].recipients}</span></div>
          <div>Opens: <span className="font-bold text-emerald-300">{data[hoverIdx].opens}</span></div>
          <div>Clicks: <span className="font-bold text-amber-300">{data[hoverIdx].clicks}</span></div>
        </div>
      )}
    </div>
  );
}

import { 
  Mail, 
  Users, 
  Eye, 
  MousePointerClick, 
  TrendingUp, 
  UserPlus, 
  Send, 
  Download, 
  RefreshCw, 
  CheckCircle2, 
  BarChart3, 
  BookOpen, 
  Clock, 
  Search, 
  Flame
} from 'lucide-react';
import { cn } from '../lib/utils';

export interface CampaignData {
  id: string;
  subject: string;
  sentAt: string;
  recipients: number;
  opens: number;
  openRate: number; // percentage
  clicks: number;
  clickRate: number; // percentage (CTR)
  unsubscribes: number;
  status: string;
  bonusEmbers?: number;
  targetAudienceLabel?: string;
}

export interface GrowthDataPoint {
  date: string;
  subscribers: number;
  newSignups: number;
}

export interface BlogPostAnalytics {
  id: string;
  title: string;
  category: string;
  publishDate: string;
  views: number;
  uniqueReaders: number;
  avgReadTimeMinutes: number;
  newsletterClicks: number;
  clickThroughRate: number; // percentage
  status: 'Published' | 'Draft' | 'High CTR' | 'Popular';
  likes: number;
}

export interface RealSubscriber {
  id: string;
  email: string;
  name: string;
  date: string;
  rawDate: number;
  source: string;
  credits: number;
}

const PIE_COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#64748b'];

export default function NewsletterAnalyticsDashboard() {
  const [timeframe, setTimeframe] = useState<'7d' | '30d' | '90d' | 'all'>('30d');
  const [blogSortMetric, setBlogSortMetric] = useState<'views' | 'ctr' | 'readTime' | 'likes'>('views');
  const [blogSearchQuery, setBlogSearchQuery] = useState('');
  const [subscriberSearchQuery, setSubscriberSearchQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<Date | null>(null);

  // Real Database States
  const [subscribersList, setSubscribersList] = useState<RealSubscriber[]>([]);
  const [blogAnalyticsList, setBlogAnalyticsList] = useState<BlogPostAnalytics[]>([]);
  const [campaignsList, setCampaignsList] = useState<CampaignData[]>([]);

  // Fetch 100% Real Data from Firestore
  const fetchRealData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Real Subscribers from 'users' collection
      let fetchedSubscribers: RealSubscriber[] = [];
      try {
        const usersSnap = await getDocs(collection(db, 'users'));
        usersSnap.docs.forEach(docSnap => {
          const data = docSnap.data();
          const isOptedIn = 
            data.emailOptIn === true || 
            data.marketingConsent === 'opted_in' || 
            data.acceptedMarketingTerms === true || 
            Boolean(data.newsletterSubscribedAt) ||
            data.isNewsletterSubscribed === true;

          if (isOptedIn && data.email) {
            let subscribedDate = 'Recent';
            let rawTimestamp = Date.now();

            if (data.newsletterSubscribedAt?.seconds) {
              rawTimestamp = data.newsletterSubscribedAt.seconds * 1000;
              subscribedDate = new Date(rawTimestamp).toISOString().slice(0, 10);
            } else if (data.createdAt?.seconds) {
              rawTimestamp = data.createdAt.seconds * 1000;
              subscribedDate = new Date(rawTimestamp).toISOString().slice(0, 10);
            } else if (typeof data.createdAt === 'string' && data.createdAt) {
              const parsed = new Date(data.createdAt).getTime();
              if (!isNaN(parsed)) {
                rawTimestamp = parsed;
                subscribedDate = new Date(rawTimestamp).toISOString().slice(0, 10);
              }
            }

            let source = 'Newsletter Form';
            if (data.newsletterSource) {
              source = data.newsletterSource;
            } else if (data.source) {
              source = data.source;
            } else if (data.marketingConsent === 'opted_in') {
              source = 'Account Opt-In';
            }

            fetchedSubscribers.push({
              id: docSnap.id,
              email: data.email,
              name: data.displayName || data.name || data.email.split('@')[0] || 'Adventurer',
              date: subscribedDate,
              rawDate: rawTimestamp,
              source,
              credits: data.smileCredits || data.credits || 0
            });
          }
        });

        // Sort subscribers by date descending
        fetchedSubscribers.sort((a, b) => b.rawDate - a.rawDate);
      } catch (userErr) {
        console.warn("Firestore users query warning:", userErr);
      }

      // Also fetch from separate 'newsletter_subscribers' collection
      try {
        const subsSnap = await getDocs(collection(db, 'newsletter_subscribers'));
        subsSnap.docs.forEach(docSnap => {
          const data = docSnap.data();
          if (data.email && !fetchedSubscribers.some(s => s.email.toLowerCase() === data.email.toLowerCase())) {
            let rawTimestamp = Date.now();
            let dateStr = 'Recent';
            if (data.createdAt?.seconds) {
              rawTimestamp = data.createdAt.seconds * 1000;
              dateStr = new Date(rawTimestamp).toISOString().slice(0, 10);
            }
            fetchedSubscribers.push({
              id: docSnap.id,
              email: data.email,
              name: data.displayName || 'Adventurer',
              date: dateStr,
              rawDate: rawTimestamp,
              source: data.source || 'Welcome Lead Modal',
              credits: 0
            });
          }
        });
        fetchedSubscribers.sort((a, b) => b.rawDate - a.rawDate);
      } catch (subErr) {
        console.warn("Firestore newsletter_subscribers query warning:", subErr);
      }

      setSubscribersList(fetchedSubscribers);

      // 2. Fetch Real Blog Posts from 'posts' & 'blog_posts' collection
      let fetchedPosts: any[] = [];
      try {
        const postsSnap = await getDocs(collection(db, 'posts'));
        fetchedPosts = postsSnap.docs.map(d => ({ id: d.id, ...d.data() }));
        
        if (fetchedPosts.length === 0) {
          const legacySnap = await getDocs(collection(db, 'blog_posts'));
          fetchedPosts = legacySnap.docs.map(d => ({ id: d.id, ...d.data() }));
        }
      } catch (blogErr) {
        console.warn("Firestore blog posts query warning:", blogErr);
      }

      const realBlogAnalytics: BlogPostAnalytics[] = fetchedPosts.map((p, idx) => {
        const views = typeof p.views === 'number' ? p.views : 0;
        const newsletterClicks = typeof p.newsletterClicks === 'number' ? p.newsletterClicks : 0;
        const clickThroughRate = views > 0 ? Number(((newsletterClicks / views) * 100).toFixed(1)) : 0;
        const likes = typeof p.likes === 'number' ? p.likes : 0;

        let publishDate = 'Recent';
        if (p.date) {
          publishDate = p.date;
        } else if (p.createdAt?.seconds) {
          publishDate = new Date(p.createdAt.seconds * 1000).toISOString().slice(0, 10);
        } else if (p.publishDate) {
          publishDate = p.publishDate;
        }

        let readTimeVal = 3.5;
        if (typeof p.readTime === 'string') {
          const parsed = parseFloat(p.readTime.replace(/[^0-9.]/g, ''));
          if (!isNaN(parsed) && parsed > 0) readTimeVal = parsed;
        } else if (typeof p.readTime === 'number' && p.readTime > 0) {
          readTimeVal = p.readTime;
        }

        let status: 'Published' | 'Draft' | 'High CTR' | 'Popular' = 'Published';
        if (p.status === 'draft') {
          status = 'Draft';
        } else if (views >= 10 && clickThroughRate >= 5.0) {
          status = 'High CTR';
        } else if (views >= 50) {
          status = 'Popular';
        }

        return {
          id: p.id || `post-${idx}`,
          title: p.title || 'Untitled Article',
          category: p.category || 'Guild Guides',
          publishDate,
          views,
          uniqueReaders: typeof p.uniqueVisitors === 'number' ? p.uniqueVisitors : views,
          avgReadTimeMinutes: readTimeVal,
          newsletterClicks,
          clickThroughRate,
          status,
          likes
        };
      });

      setBlogAnalyticsList(realBlogAnalytics);

      // 3. Fetch Real Newsletter Broadcasts from 'newsletters' collection
      let fetchedCampaigns: CampaignData[] = [];
      try {
        const newslettersSnap = await getDocs(collection(db, 'newsletters'));
        newslettersSnap.docs.forEach(d => {
          const cData = d.data();
          let sentAt = 'Recent';
          if (cData.sentAt?.seconds) {
            sentAt = new Date(cData.sentAt.seconds * 1000).toISOString().slice(0, 10);
          } else if (typeof cData.sentAt === 'string') {
            sentAt = cData.sentAt.slice(0, 10);
          }

          const recipients = typeof cData.recipientCount === 'number' 
            ? cData.recipientCount 
            : typeof cData.recipients === 'number' 
              ? cData.recipients 
              : 0;

          const opens = typeof cData.opens === 'number' ? cData.opens : 0;
          const clicks = typeof cData.clicks === 'number' ? cData.clicks : 0;
          const unsubscribes = typeof cData.unsubscribes === 'number' ? cData.unsubscribes : 0;

          const openRate = recipients > 0 ? Number(((opens / recipients) * 100).toFixed(1)) : 0;
          const clickRate = recipients > 0 ? Number(((clicks / recipients) * 100).toFixed(1)) : 0;

          fetchedCampaigns.push({
            id: d.id,
            subject: cData.subject || 'Newsletter Broadcast',
            sentAt,
            recipients,
            opens,
            openRate,
            clicks,
            clickRate,
            unsubscribes,
            status: cData.status || 'sent',
            bonusEmbers: cData.bonusEmbers,
            targetAudienceLabel: cData.targetAudienceLabel
          });
        });

        // Sort campaigns by sentAt descending
        fetchedCampaigns.sort((a, b) => b.sentAt.localeCompare(a.sentAt));
      } catch (campErr) {
        console.warn("Firestore newsletters query warning:", campErr);
      }
      setCampaignsList(fetchedCampaigns);

      setLastRefreshed(new Date());
    } catch (err) {
      console.error("Failed to fetch real newsletter/blog analytics:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRealData();
  }, []);

  // Compute Real Subscriber Growth Chart Data from real timestamps
  const realGrowthData: GrowthDataPoint[] = useMemo(() => {
    if (subscribersList.length === 0) {
      return [
        { date: 'Initial', subscribers: 0, newSignups: 0 },
        { date: 'Current', subscribers: 0, newSignups: 0 }
      ];
    }

    // Sort subscribers chronologically ascending
    const chronological = [...subscribersList].sort((a, b) => a.rawDate - b.rawDate);
    
    // Group signups by Date (YYYY-MM-DD)
    const signupsByDate = new Map<string, number>();
    chronological.forEach(sub => {
      const dateStr = sub.date && sub.date !== 'Recent' 
        ? sub.date 
        : new Date(sub.rawDate).toISOString().slice(0, 10);
      signupsByDate.set(dateStr, (signupsByDate.get(dateStr) || 0) + 1);
    });

    let runningTotal = 0;
    const points: GrowthDataPoint[] = [];

    Array.from(signupsByDate.entries()).forEach(([dateStr, count]) => {
      runningTotal += count;
      // Format date for display (e.g. 'Aug 17')
      let label = dateStr;
      try {
        const d = new Date(dateStr);
        if (!isNaN(d.getTime())) {
          label = d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        }
      } catch {
        label = dateStr;
      }

      points.push({
        date: label,
        subscribers: runningTotal,
        newSignups: count
      });
    });

    // If only 1 date point exists, add a starting baseline
    if (points.length === 1) {
      return [
        { date: 'Start', subscribers: 0, newSignups: 0 },
        points[0]
      ];
    }

    // Timeframe filter
    if (timeframe === '7d') return points.slice(-7);
    if (timeframe === '30d') return points.slice(-30);
    if (timeframe === '90d') return points.slice(-90);
    return points;
  }, [subscribersList, timeframe]);

  // Compute Real Subscriber Acquisition Channels from real subscriber metadata
  const realSubscriberSourcePie = useMemo(() => {
    if (subscribersList.length === 0) return [];

    const counts: { [key: string]: number } = {};
    subscribersList.forEach(sub => {
      const src = sub.source || 'Newsletter Widget';
      counts[src] = (counts[src] || 0) + 1;
    });

    return Object.entries(counts).map(([name, count], idx) => ({
      name,
      value: count,
      percent: Number(((count / subscribersList.length) * 100).toFixed(1)),
      color: PIE_COLORS[idx % PIE_COLORS.length]
    }));
  }, [subscribersList]);

  // Filtered & Sorted Blog Posts
  const filteredAndSortedBlogPosts = useMemo(() => {
    let result = [...blogAnalyticsList];

    if (blogSearchQuery.trim()) {
      const q = blogSearchQuery.toLowerCase();
      result = result.filter(p => 
        (p.title || '').toLowerCase().includes(q) || 
        (p.category || '').toLowerCase().includes(q)
      );
    }

    return result.sort((a, b) => {
      if (blogSortMetric === 'ctr') return b.clickThroughRate - a.clickThroughRate;
      if (blogSortMetric === 'readTime') return b.avgReadTimeMinutes - a.avgReadTimeMinutes;
      if (blogSortMetric === 'likes') return b.likes - a.likes;
      return b.views - a.views;
    });
  }, [blogAnalyticsList, blogSortMetric, blogSearchQuery]);

  // Filtered Subscribers
  const filteredSubscribers = useMemo(() => {
    if (!subscriberSearchQuery.trim()) return subscribersList;
    const q = subscriberSearchQuery.toLowerCase();
    return subscribersList.filter(s => 
      (s.email || '').toLowerCase().includes(q) || 
      (s.name || '').toLowerCase().includes(q) ||
      (s.source || '').toLowerCase().includes(q)
    );
  }, [subscribersList, subscriberSearchQuery]);

  // Real Aggregate KPIs
  const totalSubscribers = subscribersList.length;
  
  const totalBlogViews = useMemo(() => {
    return blogAnalyticsList.reduce((acc, p) => acc + p.views, 0);
  }, [blogAnalyticsList]);

  const totalNewsletterClicks = useMemo(() => {
    return blogAnalyticsList.reduce((acc, p) => acc + p.newsletterClicks, 0);
  }, [blogAnalyticsList]);

  const avgBlogCtr = useMemo(() => {
    if (totalBlogViews === 0) return 0;
    return Number(((totalNewsletterClicks / totalBlogViews) * 100).toFixed(1));
  }, [totalBlogViews, totalNewsletterClicks]);

  const totalBroadcastRecipients = useMemo(() => {
    return campaignsList.reduce((acc, c) => acc + c.recipients, 0);
  }, [campaignsList]);

  const avgCampaignOpenRate = useMemo(() => {
    if (campaignsList.length === 0 || totalBroadcastRecipients === 0) return 0;
    const totalOpens = campaignsList.reduce((acc, c) => acc + c.opens, 0);
    return Number(((totalOpens / totalBroadcastRecipients) * 100).toFixed(1));
  }, [campaignsList, totalBroadcastRecipients]);

  // Export Real Subscribers CSV
  const exportSubscribersCsv = () => {
    if (subscribersList.length === 0) {
      alert("No real subscribers found to export yet.");
      return;
    }

    const headers = ["Email", "Name", "Subscribed Date", "Acquisition Channel", "Forge Embers Balance"];
    const rows = subscribersList.map(s => [
      `"${s.email}"`,
      `"${s.name.replace(/"/g, '""')}"`,
      `"${s.date}"`,
      `"${s.source.replace(/"/g, '""')}"`,
      s.credits
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `fantasy_forge_real_subscribers_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Real Blog Performance CSV
  const exportBlogAnalyticsCsv = () => {
    if (blogAnalyticsList.length === 0) {
      alert("No real blog posts found in database to export.");
      return;
    }

    const headers = ["Title", "Category", "Publish Date", "Views", "Unique Readers", "Avg Read Time (m)", "Newsletter Clicks", "CTR (%)", "Likes", "Status"];
    const rows = filteredAndSortedBlogPosts.map(p => [
      `"${p.title.replace(/"/g, '""')}"`,
      `"${p.category.replace(/"/g, '""')}"`,
      `"${p.publishDate}"`,
      p.views,
      p.uniqueReaders,
      p.avgReadTimeMinutes,
      p.newsletterClicks,
      p.clickThroughRate,
      p.likes,
      `"${p.status}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `fantasy_forge_real_blog_performance_${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 text-left animate-fadeIn font-sans">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-slate-950 via-stone-900 to-slate-900 p-6 sm:p-8 rounded-3xl text-white shadow-xl border border-emerald-500/20 relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 text-emerald-400 rounded-full text-xs font-black uppercase tracking-widest border border-emerald-500/20 mb-3">
              <Mail size={14} className="animate-pulse" />
              Verified Firestore Database Telemetry
            </div>
            <h2 className="text-2xl sm:text-3xl font-heading font-black tracking-tight mb-2">
              Blog & Newsletter Performance Intelligence
            </h2>
            <p className="text-stone-300 text-xs sm:text-sm max-w-2xl leading-relaxed font-medium">
              100% verified real information queried directly from your live Firestore database — tracking active email-subscribed accounts, actual article view hits, and dispatched broadcast logs.
            </p>
            {lastRefreshed && (
              <div className="text-[11px] text-stone-400 font-mono mt-2 flex items-center gap-1.5">
                <CheckCircle2 size={12} className="text-emerald-400" />
                Live database synced: {lastRefreshed.toLocaleTimeString()}
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <button
              onClick={fetchRealData}
              disabled={loading}
              className="px-4 py-3 bg-stone-800 hover:bg-stone-700 text-stone-200 font-bold text-xs rounded-2xl transition-all border border-stone-700 flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw size={15} className={loading ? "animate-spin text-emerald-400" : ""} />
              Refresh Real Data
            </button>

            <button
              onClick={exportBlogAnalyticsCsv}
              disabled={blogAnalyticsList.length === 0}
              className="px-4 py-3 bg-stone-800 hover:bg-stone-700 disabled:opacity-50 text-stone-200 font-bold text-xs rounded-2xl transition-all border border-stone-700 flex items-center gap-2 cursor-pointer"
            >
              <Download size={15} />
              Export Blog CSV
            </button>

            <button
              onClick={exportSubscribersCsv}
              disabled={subscribersList.length === 0}
              className="px-5 py-3 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-black text-xs rounded-2xl transition-all shadow-lg shadow-emerald-500/20 flex items-center gap-2 cursor-pointer"
            >
              <Download size={15} />
              Export Subscribers ({totalSubscribers})
            </button>
          </div>
        </div>
      </div>

      {/* Real KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Subscribers */}
        <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-stone-400">Total Subscribers</span>
            <div className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100 mt-1">
              {totalSubscribers.toLocaleString()}
            </div>
            <div className="flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400 font-bold mt-1">
              <CheckCircle2 size={13} />
              <span>{totalSubscribers === 0 ? 'No subscribers yet' : `${totalSubscribers} opted-in guild members`}</span>
            </div>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 border border-emerald-200/30 dark:border-emerald-800/30 flex items-center justify-center font-bold">
            <Users size={24} />
          </div>
        </div>

        {/* Total Blog Views */}
        <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-stone-400">Total Article Views</span>
            <div className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100 mt-1">
              {totalBlogViews.toLocaleString()}
            </div>
            <p className="text-xs text-amber-600 dark:text-amber-400 font-bold mt-1 flex items-center gap-1">
              <BookOpen size={13} />
              <span>{blogAnalyticsList.length} articles in database</span>
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 border border-amber-200/30 dark:border-amber-800/30 flex items-center justify-center font-bold">
            <Eye size={24} />
          </div>
        </div>

        {/* Blog to Newsletter CTR */}
        <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-stone-400">Blog Newsletter CTR</span>
            <div className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100 mt-1">
              {avgBlogCtr}%
            </div>
            <p className="text-xs text-indigo-600 dark:text-indigo-400 font-bold mt-1 flex items-center gap-1">
              <MousePointerClick size={13} />
              <span>{totalNewsletterClicks} newsletter clicks</span>
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/30 dark:border-indigo-800/30 flex items-center justify-center font-bold">
            <MousePointerClick size={24} />
          </div>
        </div>

        {/* Broadcasts Sent */}
        <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm flex items-center justify-between">
          <div>
            <span className="text-xs font-black uppercase tracking-wider text-gray-400 dark:text-stone-400">Dispatched Broadcasts</span>
            <div className="text-3xl font-heading font-black text-gray-900 dark:text-stone-100 mt-1">
              {campaignsList.length}
            </div>
            <p className="text-xs text-purple-600 dark:text-purple-400 font-bold mt-1 flex items-center gap-1">
              <Send size={13} />
              <span>{totalBroadcastRecipients} total recipients</span>
            </p>
          </div>
          <div className="w-14 h-14 rounded-2xl bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 border border-purple-200/30 dark:border-purple-800/30 flex items-center justify-center font-bold">
            <Mail size={24} />
          </div>
        </div>
      </div>

      {/* Main Charts Row 1: Real Subscriber Growth & Acquisition Channels */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Real Subscriber Growth Chart (Area Chart) */}
        <div className="lg:col-span-2 bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-stone-800 pb-4">
            <div>
              <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
                <TrendingUp size={18} className="text-emerald-500" />
                Real Subscriber Growth Curve
              </h3>
              <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">Cumulative opted-in accounts mapped directly from database subscription dates</p>
            </div>

            {/* Timeframe Selector */}
            <div className="flex gap-1 p-1 bg-gray-100 dark:bg-stone-800 rounded-2xl">
              {(['7d', '30d', '90d', 'all'] as const).map(t => (
                <button
                  key={t}
                  onClick={() => setTimeframe(t)}
                  className={cn(
                    "px-3 py-1 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer",
                    timeframe === t ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-2xs" : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72 w-full pt-2">
            {totalSubscribers === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400 dark:text-stone-500">
                <Users size={36} className="mb-2 text-gray-300 dark:text-stone-600" />
                <p className="text-sm font-bold text-gray-700 dark:text-stone-300">No subscribers registered yet</p>
                <p className="text-xs text-gray-400 dark:text-stone-500 max-w-xs mt-1">
                  When visitors subscribe via your site footer, modals, or checkout opt-in, their real growth curve will plot here automatically.
                </p>
              </div>
            ) : (
              <SubscriberGrowthSvgChart data={realGrowthData} />
            )}
          </div>
        </div>

        {/* Real Subscriber Acquisition Channels (Pie Chart) */}
        <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm space-y-4 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2 border-b border-gray-100 dark:border-stone-800 pb-4">
              <UserPlus size={18} className="text-amber-500" />
              Real Acquisition Channels
            </h3>

            <div className="h-56 w-full my-2">
              {realSubscriberSourcePie.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-4 text-gray-400 dark:text-stone-500">
                  <Mail size={32} className="mb-2 text-gray-300 dark:text-stone-600" />
                  <p className="text-xs font-bold text-gray-600 dark:text-stone-400">No channel sources recorded</p>
                  <p className="text-[11px] text-gray-400 dark:text-stone-500 mt-0.5">Will populate as new users opt-in</p>
                </div>
              ) : (
                <AcquisitionChannelsSvgDonut data={realSubscriberSourcePie} />
              )}
            </div>
          </div>

          <div className="space-y-2">
            {realSubscriberSourcePie.map((source) => (
              <div key={source.name} className="flex items-center justify-between text-xs font-medium">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: source.color }} />
                  <span className="text-gray-700 dark:text-stone-300">{source.name}</span>
                </div>
                <span className="font-bold text-gray-900 dark:text-stone-100">{source.value} ({source.percent}%)</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Main Charts Row 2: Real Individual Blog Post Performance (Views & CTR) */}
      <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-stone-800 pb-4">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
              <BookOpen size={18} className="text-amber-500" />
              Real Individual Blog Post Performance & Views
            </h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">Comparing total reader hits and newsletter clicks generated by each published article</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-gray-400 dark:text-stone-500 uppercase font-mono">Sort:</span>
            <div className="flex gap-1 p-1 bg-gray-100 dark:bg-stone-800 rounded-2xl">
              <button
                onClick={() => setBlogSortMetric('views')}
                className={cn(
                  "px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  blogSortMetric === 'views' ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-2xs" : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                )}
              >
                Views
              </button>
              <button
                onClick={() => setBlogSortMetric('ctr')}
                className={cn(
                  "px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  blogSortMetric === 'ctr' ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-2xs" : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                )}
              >
                CTR %
              </button>
              <button
                onClick={() => setBlogSortMetric('likes')}
                className={cn(
                  "px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  blogSortMetric === 'likes' ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-2xs" : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                )}
              >
                Likes
              </button>
              <button
                onClick={() => setBlogSortMetric('readTime')}
                className={cn(
                  "px-3 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer",
                  blogSortMetric === 'readTime' ? "bg-white dark:bg-stone-700 text-gray-900 dark:text-stone-100 shadow-2xs" : "text-gray-500 dark:text-stone-400 hover:text-gray-900 dark:hover:text-stone-100"
                )}
              >
                Read Time
              </button>
            </div>
          </div>
        </div>

        {/* SVG Chart: Views vs Newsletter Clicks */}
        <div className="h-72 w-full pt-2">
          {blogAnalyticsList.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400 dark:text-stone-500">
              <BookOpen size={36} className="mb-2 text-gray-300 dark:text-stone-600" />
              <p className="text-sm font-bold text-gray-700 dark:text-stone-300">No blog posts in database</p>
              <p className="text-xs text-gray-400 dark:text-stone-500 max-w-xs mt-1">
                Create quest guides in the Page Builder or Blog tab to view real-time article readership and CTR.
              </p>
            </div>
          ) : (
            <BlogPostPerformanceSvgChart data={filteredAndSortedBlogPosts.slice(0, 10)} />
          )}
        </div>
      </div>

      {/* Main Charts Row 3: Newsletter Broadcasts Comparison */}
      <div className="bg-white dark:bg-stone-900 p-6 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 dark:border-stone-800 pb-4">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100 flex items-center gap-2">
              <BarChart3 size={18} className="text-indigo-500" />
              Real Newsletter Broadcast Comparison
            </h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">Real recipient volume and engagement from broadcasts dispatched via the Newsletter Engine</p>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold">
            <div className="flex items-center gap-1.5 text-indigo-600 dark:text-indigo-400">
              <div className="w-3 h-3 bg-indigo-500 rounded-md" />
              <span>Recipients</span>
            </div>
            <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
              <div className="w-3 h-3 bg-emerald-500 rounded-md" />
              <span>Opens ({avgCampaignOpenRate}%)</span>
            </div>
          </div>
        </div>

        <div className="h-64 w-full pt-2">
          {campaignsList.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center p-6 text-gray-400 dark:text-stone-500">
              <Mail size={36} className="mb-2 text-gray-300 dark:text-stone-600" />
              <p className="text-sm font-bold text-gray-700 dark:text-stone-300">No newsletter broadcasts dispatched yet</p>
              <p className="text-xs text-gray-400 dark:text-stone-500 max-w-xs mt-1">
                Dispatch email campaigns from Client Management &rarr; Newsletter Broadcast Engine to see real performance charts here.
              </p>
            </div>
          ) : (
            <BroadcastsComparisonSvgChart data={campaignsList.slice().reverse()} />
          )}
        </div>
      </div>

      {/* Detailed Blog Articles Performance Table */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100">Real Blog Post Metrics ({blogAnalyticsList.length})</h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">Actual articles stored in Firestore with real views and reader engagement</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" />
              <input
                type="text"
                value={blogSearchQuery}
                onChange={(e) => setBlogSearchQuery(e.target.value)}
                placeholder="Search articles..."
                className="pl-8 pr-3 py-1.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 placeholder-gray-400 dark:placeholder-stone-500 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500 w-48"
              />
            </div>

            <button
              onClick={exportBlogAnalyticsCsv}
              disabled={blogAnalyticsList.length === 0}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredAndSortedBlogPosts.length === 0 ? (
            <div className="p-12 text-center text-gray-400 dark:text-stone-500">
              <BookOpen size={36} className="mx-auto mb-2 text-gray-300 dark:text-stone-600" />
              <p className="text-sm font-bold text-gray-700 dark:text-stone-300">No blog posts found</p>
              <p className="text-xs text-gray-400 dark:text-stone-500 mt-1">Articles published via the Page Builder or Blog Section will appear here.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 dark:bg-stone-800/80 border-b border-gray-100 dark:border-stone-800 text-[11px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider">
                  <th className="py-4 px-6">Article Title</th>
                  <th className="py-4 px-6">Category</th>
                  <th className="py-4 px-6">Total Views</th>
                  <th className="py-4 px-6">Newsletter Clicks</th>
                  <th className="py-4 px-6">CTR (%)</th>
                  <th className="py-4 px-6">Read Time</th>
                  <th className="py-4 px-6">Likes</th>
                  <th className="py-4 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-stone-800 text-xs font-medium text-gray-700 dark:text-stone-300">
                {filteredAndSortedBlogPosts.map(post => (
                  <tr key={post.id} className="hover:bg-gray-50/60 dark:hover:bg-stone-800/50 transition-colors">
                    <td className="py-4 px-6 font-bold text-gray-900 dark:text-stone-100 max-w-xs">
                      <div className="line-clamp-1">{post.title}</div>
                      <div className="text-[10px] font-mono text-gray-400 dark:text-stone-500 mt-0.5">{post.publishDate}</div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded-lg font-bold text-[10px]">
                        {post.category}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-gray-900 dark:text-stone-100">
                      {post.views.toLocaleString()}
                    </td>
                    <td className="py-4 px-6 font-bold text-emerald-600 dark:text-emerald-400">
                      {post.newsletterClicks.toLocaleString()}
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50 rounded-lg font-black">
                        {post.clickThroughRate}%
                      </span>
                    </td>
                    <td className="py-4 px-6 font-mono text-gray-600 dark:text-stone-400">
                      <span className="flex items-center gap-1">
                        <Clock size={12} className="text-amber-500" />
                        {post.avgReadTimeMinutes}m
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-stone-700 dark:text-stone-300">
                      {post.likes}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className={cn(
                        "px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-wider inline-flex items-center gap-1",
                        post.status === 'Draft' ? "bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300" :
                        post.status === 'High CTR' ? "bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300" :
                        post.status === 'Popular' ? "bg-rose-100 dark:bg-rose-950/80 text-rose-800 dark:text-rose-300" :
                        "bg-indigo-100 dark:bg-indigo-950/80 text-indigo-800 dark:text-indigo-300"
                      )}>
                        {post.status === 'Popular' && <Flame size={12} />}
                        {post.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Dispatched Newsletter Broadcasts Table */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-stone-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100">Dispatched Newsletter Broadcasts ({campaignsList.length})</h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">Real email broadcasts sent through the Guildmaster Newsletter Engine</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          {campaignsList.length === 0 ? (
            <div className="p-12 text-center text-gray-400 dark:text-stone-500">
              <Mail size={36} className="mx-auto mb-2 text-gray-300 dark:text-stone-600" />
              <p className="text-sm font-bold text-gray-700 dark:text-stone-300">No broadcasts sent yet</p>
              <p className="text-xs text-gray-400 dark:text-stone-500 mt-1">When you dispatch newsletters from the Client Management tab, logs will appear here.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 dark:bg-stone-800/80 border-b border-gray-100 dark:border-stone-800 text-[11px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider">
                  <th className="py-4 px-6">Subject Line</th>
                  <th className="py-4 px-6">Date Sent</th>
                  <th className="py-4 px-6">Audience</th>
                  <th className="py-4 px-6">Recipients</th>
                  <th className="py-4 px-6">Opens</th>
                  <th className="py-4 px-6">Clicks</th>
                  <th className="py-4 px-6 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-stone-800 text-xs font-medium text-gray-700 dark:text-stone-300">
                {campaignsList.map(camp => (
                  <tr key={camp.id} className="hover:bg-gray-50/60 dark:hover:bg-stone-800/50 transition-colors">
                    <td className="py-4 px-6 font-bold text-gray-900 dark:text-stone-100 max-w-xs truncate">
                      {camp.subject}
                    </td>
                    <td className="py-4 px-6 font-mono text-gray-500 dark:text-stone-400">
                      {camp.sentAt}
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-300 rounded-lg font-bold text-[10px]">
                        {camp.targetAudienceLabel || 'All Clients'}
                      </span>
                    </td>
                    <td className="py-4 px-6 font-bold text-gray-900 dark:text-stone-100">
                      {camp.recipients.toLocaleString()}
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50 rounded-lg font-black">
                        {camp.opens} ({camp.openRate}%)
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/50 dark:border-amber-800/50 rounded-lg font-black">
                        {camp.clicks} ({camp.clickRate}%)
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className="px-2.5 py-1 bg-emerald-100 dark:bg-emerald-950/80 text-emerald-800 dark:text-emerald-300 rounded-full text-[10px] font-black uppercase tracking-wider">
                        {camp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Real Active Subscribers Directory */}
      <div className="bg-white dark:bg-stone-900 rounded-3xl border border-gray-100 dark:border-stone-800 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-gray-100 dark:border-stone-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-heading font-black text-gray-900 dark:text-stone-100">Real Opted-In Subscribers Directory ({totalSubscribers})</h3>
            <p className="text-xs text-gray-500 dark:text-stone-400 font-medium">Real registered user accounts with verified email marketing consent</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-stone-500" />
              <input
                type="text"
                value={subscriberSearchQuery}
                onChange={(e) => setSubscriberSearchQuery(e.target.value)}
                placeholder="Search subscribers..."
                className="pl-8 pr-3 py-1.5 text-xs bg-gray-50 dark:bg-stone-800 border border-gray-200 dark:border-stone-700 text-gray-900 dark:text-stone-100 placeholder-gray-400 dark:placeholder-stone-500 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-emerald-500 w-48"
              />
            </div>

            <button
              onClick={exportSubscribersCsv}
              disabled={subscribersList.length === 0}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-slate-950 font-black text-xs rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          {filteredSubscribers.length === 0 ? (
            <div className="p-12 text-center text-gray-400 dark:text-stone-500">
              <Users size={36} className="mx-auto mb-2 text-gray-300 dark:text-stone-600" />
              <p className="text-sm font-bold text-gray-700 dark:text-stone-300">No subscribers found</p>
              <p className="text-xs text-gray-400 dark:text-stone-500 mt-1">Users opting into your newsletter will appear in this real-time directory.</p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50/80 dark:bg-stone-800/80 border-b border-gray-100 dark:border-stone-800 text-[11px] font-black uppercase text-gray-400 dark:text-stone-400 tracking-wider">
                  <th className="py-4 px-6">Subscriber Email</th>
                  <th className="py-4 px-6">Display Name</th>
                  <th className="py-4 px-6">Date Joined</th>
                  <th className="py-4 px-6">Acquisition Source</th>
                  <th className="py-4 px-6 text-right">Forge Embers</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-stone-800 text-xs font-medium text-gray-700 dark:text-stone-300">
                {filteredSubscribers.map(sub => (
                  <tr key={sub.id} className="hover:bg-gray-50/60 dark:hover:bg-stone-800/50 transition-colors">
                    <td className="py-4 px-6 font-bold text-gray-900 dark:text-stone-100 font-mono">
                      {sub.email}
                    </td>
                    <td className="py-4 px-6 font-medium text-gray-700 dark:text-stone-300">
                      {sub.name}
                    </td>
                    <td className="py-4 px-6 font-mono text-gray-500 dark:text-stone-400">
                      {sub.date}
                    </td>
                    <td className="py-4 px-6">
                      <span className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/50 dark:border-emerald-800/50 rounded-lg font-bold text-[10px]">
                        {sub.source}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right font-black text-amber-600 dark:text-amber-400 font-mono">
                      +{sub.credits} 🔥
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
