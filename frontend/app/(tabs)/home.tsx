import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Image,
  RefreshControl,
  Alert
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;

export default function HomeScreen() {
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [outfit, setOutfit] = useState<any>(null);
  const [weather, setWeather] = useState<any>(null);
  const [userId, setUserId] = useState<string | null>(null);

  // useEffect(() => {
  //   loadUserId();
  // }, []);

  const loadUserId = async () => {
    const id = await AsyncStorage.getItem('userId');
    setUserId(id);
    if (id) {
      generateOutfit(id);
    }
  };

  const generateOutfit = async (userIdParam?: string) => {
    const id = userIdParam || userId;
    if (!id) return;

    setLoading(true);
    try {
      const response = await axios.post(`${API_URL}/api/outfits/generate`, {
        user_id: id,
        occasion: 'daily'
      });

      setOutfit(response.data);
      setWeather(response.data.weather);
    } catch (error: any) {
      console.error('Generate outfit error:', error);
      if (error.response?.status === 400 && error.response?.data?.detail?.includes('at least 2 wardrobe items')) {
        Alert.alert(
          'Build Your Wardrobe',
          'Add at least 2 items to your wardrobe to get outfit suggestions!',
          [{ text: 'OK' }]
        );
      } else {
        Alert.alert('Error', error.response?.data?.detail || 'Failed to generate outfit');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    generateOutfit();
  };

  const getWeatherIcon = (condition: string) => {
    const icons: any = {
      Clear: 'sunny',
      Clouds: 'cloudy',
      Rain: 'rainy',
      Snow: 'snow',
      Thunderstorm: 'thunderstorm',
      Drizzle: 'rainy',
      Mist: 'cloudy',
      Fog: 'cloudy',
    };
    return icons[condition] || 'partly-sunny';
  };

  if (!userId) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#4a90e2" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#4a90e2" />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Todays Outfit</Text>
          <Text style={styles.headerSubtitle}>Personalized for you</Text>
        </View>

        {weather && (
          <View style={styles.weatherCard}>
            <View style={styles.weatherHeader}>
              <Ionicons
                name={getWeatherIcon(weather.condition)}
                size={40}
                color="#4a90e2"
              />
              <View style={styles.weatherInfo}>
                <Text style={styles.weatherTemp}>{Math.round(weather.temperature)}°C</Text>
                <Text style={styles.weatherDesc}>{weather.description}</Text>
              </View>
            </View>
            <View style={styles.weatherDetails}>
              <View style={styles.weatherDetail}>
                <Ionicons name="water" size={16} color="#888" />
                <Text style={styles.weatherDetailText}>{weather.humidity}%</Text>
              </View>
              <View style={styles.weatherDetail}>
                <Ionicons name="speedometer" size={16} color="#888" />
                <Text style={styles.weatherDetailText}>{weather.wind_speed} m/s</Text>
              </View>
            </View>
          </View>
        )}

        {loading && !outfit ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#4a90e2" />
            <Text style={styles.loadingText}>Creating your outfit...</Text>
          </View>
        ) : outfit ? (
          <View style={styles.outfitSection}>
            <View style={styles.outfitHeader}>
              <Text style={styles.sectionTitle}>Your Outfit</Text>
              <TouchableOpacity
                style={styles.refreshButton}
                onPress={() => generateOutfit()}
                disabled={loading}
              >
                <Ionicons name="refresh" size={20} color="#4a90e2" />
                <Text style={styles.refreshButtonText}>New Outfit</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.itemsGrid}>
              {outfit.items.map((item: any, index: number) => (
                <View key={item.id} style={styles.itemCard}>
                  <Image
                    source={{ uri: item.image_base64 }}
                    style={styles.itemImage}
                    resizeMode="cover"
                  />
                  <View style={styles.itemInfo}>
                    <Text style={styles.itemType}>{item.type}</Text>
                    <Text style={styles.itemColor}>{item.color}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.recommendationCard}>
              <View style={styles.recommendationHeader}>
                <Ionicons name="bulb" size={20} color="#4a90e2" />
                <Text style={styles.recommendationTitle}>Why this outfit?</Text>
              </View>
              <Text style={styles.recommendationText}>{outfit.recommendation}</Text>
            </View>
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <Ionicons name="shirt-outline" size={64} color="#333" />
            <Text style={styles.emptyTitle}>No Outfit Yet</Text>
            <Text style={styles.emptyText}>
              Add items to your wardrobe to get personalized outfit recommendations
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a0a',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 14,
    color: '#888',
  },
  weatherCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#333',
  },
  weatherHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  weatherInfo: {
    marginLeft: 16,
    flex: 1,
  },
  weatherTemp: {
    fontSize: 32,
    fontWeight: 'bold',
    color: '#fff',
  },
  weatherDesc: {
    fontSize: 14,
    color: '#888',
    textTransform: 'capitalize',
  },
  weatherDetails: {
    flexDirection: 'row',
    gap: 16,
  },
  weatherDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  weatherDetailText: {
    fontSize: 14,
    color: '#888',
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  loadingText: {
    fontSize: 16,
    color: '#888',
    marginTop: 16,
  },
  outfitSection: {
    marginBottom: 24,
  },
  outfitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  refreshButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#1a1a1a',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#4a90e2',
  },
  refreshButtonText: {
    fontSize: 14,
    color: '#4a90e2',
    fontWeight: '600',
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  itemCard: {
    width: '48%',
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#333',
  },
  itemImage: {
    width: '100%',
    height: 160,
    backgroundColor: '#222',
  },
  itemInfo: {
    padding: 12,
  },
  itemType: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
    textTransform: 'capitalize',
    marginBottom: 4,
  },
  itemColor: {
    fontSize: 12,
    color: '#888',
    textTransform: 'capitalize',
  },
  recommendationCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#333',
  },
  recommendationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  recommendationTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  recommendationText: {
    fontSize: 14,
    color: '#ccc',
    lineHeight: 20,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#888',
    textAlign: 'center',
    paddingHorizontal: 32,
  },
});